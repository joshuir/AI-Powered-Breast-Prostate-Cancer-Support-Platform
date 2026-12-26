import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "@/db";
import { appointments, careAssignments, notifications, practitioners, reminders, sessions, specialties, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { directory } from "@/server/booking";
import { range, shift } from "@/server/calendar";
import { DEMO, resetDemo } from "@/server/demo";
import { canOpenRecord } from "@/server/records";
import { planReminders, prefsOf, runDue, savePrefs } from "@/server/reminders";
import { beginMfa, forgotPassword, readSession, register, startSession } from "@/server/auth/service";
import type { Role } from "@/server/permissions";
import { sha256 } from "@/server/auth/crypto";

const H = 3_600_000;
const make = async (role: Role) => (await db.insert(users).values({ email: `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}@example.test`, name: `Test ${role}`, role, emailVerifiedAt: new Date() }).returning())[0];
const person = async (id: string) => (await db.select().from(users).where(eq(users.id, id)))[0];
let doctor: typeof users.$inferSelect, patient: typeof users.$inferSelect;
const book = async (inHours: number) => { const s = new Date(Date.now() + inHours * H); const [a] = await db.insert(appointments).values({ patientId: patient.id, practitionerId: doctor.id, startsAt: s, endsAt: new Date(+s + H / 2), mode: "VIRTUAL" }).returning(); await planReminders(a.id); return a; };
const rows = (id: string) => db.select().from(reminders).where(eq(reminders.appointmentId, id));
const told = (id: string) => db.select().from(notifications).where(eq(notifications.userId, id));

beforeAll(async () => {
  await sql`drop schema public cascade`; await sql`create schema public`; await sql`drop schema if exists drizzle cascade`;
  await migrate(db, { migrationsFolder: "drizzle" });
  await seed(); await resetDemo();
  doctor = await make("DOCTOR"); patient = await make("PATIENT");
  await db.insert(practitioners).values({ userId: doctor.id, profession: "Oncologist", registrationBody: "MDC", registrationNumber: "T1", verifiedAt: new Date(), published: true, bio: "Test", cancers: ["breast-cancer"] });
});
afterAll(() => sql.end());

describe("appointment reminders", () => {
  it("plans 24 hours and 1 hour for both people", async () => {
    const a = await book(72), r = await rows(a.id);
    expect(r).toHaveLength(4);
    expect(r.filter((x) => x.userId === patient.id).map((x) => (+a.startsAt - +x.dueAt) / H).sort((x, y) => x - y)).toEqual([1, 24]);
  });
  it("leaves out times that have already passed", async () => {
    expect((await rows((await book(5)).id)).map((r) => r.minutes)).toEqual([60, 60]);
  });
  it("delivers each reminder once, on time, to both people", async () => {
    const a = await book(30), at = new Date(+a.startsAt - 24 * H + 60_000);
    const before = (await told(patient.id)).length, both = (await told(doctor.id)).length;
    await runDue(patient.id, at); await runDue(patient.id, at); await runDue(doctor.id, at);
    const mine = await told(patient.id);
    expect(mine.length).toBe(before + 1);
    expect(mine.some((n) => n.title === "Your appointment is in 24 hours")).toBe(true);
    expect((await told(doctor.id)).length).toBe(both + 1);
  });
  it("sends only the closest reminder when several are waiting", async () => {
    const a = await book(40), before = (await told(patient.id)).length;
    await runDue(patient.id, new Date(+a.startsAt - 30 * 60_000));
    const fresh = (await told(patient.id)).slice().sort((x, y) => +y.createdAt - +x.createdAt).slice(0, (await told(patient.id)).length - before);
    expect(fresh.filter((n) => /30 minutes/.test(n.title))).toHaveLength(1);
  });
  it("sends nothing for a cancelled visit, or one that has started", async () => {
    const a = await book(50); await db.update(appointments).set({ status: "CANCELLED" }).where(eq(appointments.id, a.id)); await planReminders(a.id);
    expect(await rows(a.id)).toHaveLength(0);
    const b = await book(60), before = (await told(doctor.id)).filter((n) => n.url?.includes(b.id)).length;
    await runDue(doctor.id, new Date(+b.startsAt + 60_000));
    expect((await told(doctor.id)).filter((n) => n.url?.includes(b.id)).length).toBe(before);
  });
  it("applies a changed preference to appointments already booked, for that person only", async () => {
    const a = await book(200);
    await savePrefs(patient.id, { minutes: [2880, 15, 999], inApp: true, email: false });
    expect(await prefsOf(patient.id)).toEqual({ minutes: [2880, 15], inApp: true, email: false });
    const r = await rows(a.id);
    expect(r.filter((x) => x.userId === patient.id).map((x) => x.minutes).sort((x, y) => x - y)).toEqual([15, 2880]);
    expect(r.filter((x) => x.userId === doctor.id).map((x) => x.minutes).sort((x, y) => x - y)).toEqual([60, 1440]);
  });
  it("hands emails to the provider with the exact time, and cancels them with the appointment", async () => {
    const calls: { url: string; body: { scheduled_at?: string; to?: string; text?: string } }[] = [];
    const server: Server = createServer((q, s) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { calls.push({ url: q.url!, body: b ? JSON.parse(b) : {} }); s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ id: `mail-${calls.length}` })); }); });
    await new Promise<void>((r) => server.listen(0, r));
    Object.assign(process.env, { RESEND_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}`, RESEND_API_KEY: "test", MAIL_FROM: "a@example.test", MAIL_MODE: "", NODE_ENV: "production" });
    try {
      const a = await book(100); // the patient turned email off above, so only the doctor's two are scheduled
      expect(calls.map((c) => c.body.scheduled_at).sort()).toEqual([24, 1].map((h) => new Date(+a.startsAt - h * H).toISOString()).sort());
      expect(calls.every((c) => c.body.to === doctor.email && !/cancer|symptom/i.test(c.body.text!.replace(/Anidaso/g, "")))).toBe(true);
      await db.update(appointments).set({ status: "CANCELLED" }).where(eq(appointments.id, a.id)); await planReminders(a.id);
      expect(calls.filter((c) => /\/cancel$/.test(c.url)).map((c) => c.url).sort()).toEqual(["/emails/mail-1/cancel", "/emails/mail-2/cancel"]);
      const n = calls.length; await planReminders("d0000000-0000-4000-8000-000000000406"); expect(calls.length).toBe(n); // never for demo accounts
    } finally { Object.assign(process.env, { MAIL_MODE: "file", NODE_ENV: "test" }); for (const k of ["RESEND_BASE_URL", "RESEND_API_KEY", "MAIL_FROM"]) delete process.env[k]; server.close(); }
  });
});

describe("demo accounts", () => {
  it("can be reset again and again to the same sample records", async () => {
    const n = () => db.$count(appointments, eq(appointments.patientId, DEMO.patient));
    const first = await n(); await resetDemo(); expect(await n()).toBe(first); expect(first).toBeGreaterThan(4);
  });
  it("are listed only for each other", async () => {
    expect((await directory()).map((d) => d.id)).toEqual([doctor.id]);
    expect((await directory(true)).map((d) => d.id).sort()).toEqual([DEMO.doctor, DEMO.radiologist].sort());
  });
  it("let the demo doctor open demo records, and never a real one", async () => {
    const d = await person(DEMO.doctor);
    expect(await canOpenRecord(d, DEMO.patient)).toBe(true);
    const [sp] = await db.select().from(specialties).limit(1);
    await db.insert(careAssignments).values([{ patientId: patient.id, practitionerId: DEMO.doctor, specialtyId: sp.id }, { patientId: DEMO.patient, practitionerId: doctor.id, specialtyId: sp.id }]);
    expect(await canOpenRecord(d, patient.id)).toBe(false); // even with an assignment made by mistake
    expect(await canOpenRecord(doctor, DEMO.patient)).toBe(false);
    expect(await canOpenRecord(await person(DEMO.patient), patient.id)).toBe(false);
  });
  it("skip the two-step code, while real staff still need it", async () => {
    const a = await startSession(await person(DEMO.doctor), false, null), b = await startSession(doctor, false, null);
    expect((await readSession(a.token))?.stage).toBe("READY");
    expect((await readSession(b.token))?.stage).toBe("SET_UP_CODE");
  });
  it("cannot have their sign-in settings changed", async () => {
    const d = await person(DEMO.doctor);
    await expect(beginMfa(d)).rejects.toThrow();
    expect((await forgotPassword(d.email, "1.1.1.1")).ok).toBe(true);
    expect((await register({ name: "Someone Else", email: d.email, password: "river lantern copper field" }, "1.1.1.1")).ok).toBe(true);
    expect((await person(DEMO.doctor)).name).toBe("Kwame Boateng");
    expect(Number((await sql`select count(*) from auth_tokens where user_id = ${DEMO.doctor}`)[0].count)).toBe(0);
  });
  it("only two can sign in", async () => {
    expect(await db.$count(users, and(eq(users.demo, true), isNotNull(users.passwordHash)))).toBe(2);
    expect(await db.$count(users, and(eq(users.demo, true), isNull(users.passwordHash)))).toBe(5);
  });
});

describe("background checks", () => {
  it("do not keep a session alive", async () => {
    const s = await startSession(patient, false, null), old = new Date(Date.now() - 10 * 60_000);
    const seen = async () => +(await db.select().from(sessions).where(eq(sessions.tokenHash, sha256(s.token))))[0].lastSeenAt;
    await db.update(sessions).set({ lastSeenAt: old }).where(eq(sessions.tokenHash, sha256(s.token)));
    await readSession(s.token, { touch: false });
    expect(await seen()).toBe(+old);
    await readSession(s.token);
    expect(await seen()).toBeGreaterThan(+old);
  });
});

describe("calendar", () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`), iso = (x: Date) => x.toISOString().slice(0, 10);
  it("starts weeks on Monday and fills whole weeks in a month", () => {
    expect(range("week", d("2026-12-27")).map(iso)).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
    for (let m = 0; m < 24; m++) { const x = range("month", new Date(Date.UTC(2026, m, 15))); expect(x.length % 7).toBe(0); expect(x[0].getUTCDay()).toBe(1); expect(x.filter((y) => y.getUTCMonth() === m % 12).length).toBe(new Date(Date.UTC(2026, m + 1, 0)).getUTCDate()); }
  });
  it("never skips a short month", () => { expect(iso(shift("month", d("2027-01-31"), 1))).toBe("2027-02-01"); expect(iso(shift("month", d("2027-01-31"), -1))).toBe("2026-12-01"); });
});
