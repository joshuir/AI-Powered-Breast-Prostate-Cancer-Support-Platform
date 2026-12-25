import { rmSync, readdirSync, readFileSync } from "node:fs";
import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "@/db";
import { auditLog, careAssignments, practitioners, rateLimits, recoveryCodes, searchDocuments, sessions, specialties, users } from "@/db/schema";
import { seed } from "@/db/seed";
import * as auth from "@/server/auth/service";
import { matchTotp, open, stepNow, totp } from "@/server/auth/crypto";
import { can, manageableRoles, PERMISSIONS, ROLES, type Role } from "@/server/permissions";
import { canOpenRecord } from "@/server/records";
import { didYouMean, search } from "@/server/search";
import { safeSearchTerm } from "@/server/counts";

const PW = "correct horse battery", MAIL = ".dev-mail";
const lastMail = (to: string) => readFileSync(`${MAIL}/${readdirSync(MAIL).filter((f) => f.includes(to)).sort().at(-1)}`, "utf8");
const tokenFrom = (to: string) => lastMail(to).match(/token=([\w-]+)/)![1];
const get = async (email: string) => (await db.select().from(users).where(eq(users.email, email)))[0];
const make = async (role: Role, email = `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}@example.test`) =>
  (await db.insert(users).values({ email, name: `Test ${ROLES[role]}`, role, emailVerifiedAt: new Date() }).returning())[0];

beforeAll(async () => {
  rmSync(MAIL, { recursive: true, force: true });
  await sql`drop schema public cascade`; await sql`create schema public`; await sql`drop schema if exists drizzle cascade`;
  await migrate(db, { migrationsFolder: "drizzle" });
  await seed();
});
beforeEach(() => db.delete(rateLimits));
afterAll(() => sql.end());

describe("two-step codes", () => {
  it("matches the RFC 6238 test values", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totp(secret, stepNow(59_000))).toBe("287082");
    expect(totp(secret, stepNow(1111111109_000))).toBe("081804");
  });
  it("refuses a code that was already used", () => {
    const s = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", ms = 59_000;
    expect(matchTotp(s, "287082", null, ms)).toBe(1);
    expect(matchTotp(s, "287082", 1, ms)).toBeNull();
  });
});

describe("patient accounts", () => {
  it("registers, confirms the email once, then signs in", async () => {
    const email = "ama@example.test";
    expect((await auth.register({ name: "Ama Test", email: " AMA@example.test ", password: PW }, "1")).ok).toBe(true);
    expect((await auth.signIn({ email, password: PW }, "1", null)).ok).toBe(false);
    const t = tokenFrom(email);
    expect((await auth.confirmEmail(t)).ok).toBe(true);
    expect((await auth.confirmEmail(t)).ok).toBe(false);
    const s = await auth.signIn({ email, password: PW }, "1", null);
    expect(s.ok && !s.needsCode).toBe(true);
    if (s.ok) expect((await auth.readSession(s.token))?.stage).toBe("READY");
    expect((await get(email)).role).toBe("PATIENT");
  });
  it("does not reveal that an email is already registered", async () => {
    const before = (await get("ama@example.test")).passwordHash;
    expect(await auth.register({ name: "X", email: "ama@example.test", password: "another password 1" }, "2")).toEqual({ ok: true });
    expect((await get("ama@example.test")).passwordHash).toBe(before);
  });
  it("blocks repeated wrong passwords, even when the right one follows", async () => {
    for (let i = 0; i < 8; i++) await auth.signIn({ email: "ama@example.test", password: "wrong" }, "3", null);
    const r = await auth.signIn({ email: "ama@example.test", password: PW }, "3", null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Too many/);
  });
  it("resets a password once and signs out every device", async () => {
    const email = "ama@example.test";
    const s = await auth.signIn({ email, password: PW }, "4", null);
    await auth.forgotPassword(email, "4");
    const t = tokenFrom(email);
    expect((await auth.setPassword(t, "a brand new password")).ok).toBe(true);
    expect((await auth.setPassword(t, "a second change")).ok).toBe(false);
    if (s.ok) expect(await auth.readSession(s.token)).toBeNull();
    expect((await auth.signIn({ email, password: "a brand new password" }, "4", null)).ok).toBe(true);
  });
  it("ends an idle session", async () => {
    const u = await get("ama@example.test"), s = await auth.startSession(u, false, null);
    await db.update(sessions).set({ lastSeenAt: new Date(Date.now() - 61 * 60_000) }).where(eq(sessions.userId, u.id));
    expect(await auth.readSession(s.token)).toBeNull();
  });
});

describe("first setup and staff", () => {
  it("creates one Super Administrator, needs the code, and works once", async () => {
    const who = { name: "Owner", email: "owner@example.test", password: PW };
    expect((await auth.firstSetup({ ...who, token: "guess" }, "5")).ok).toBe(false);
    const two = await Promise.all([auth.firstSetup({ ...who, token: "test-setup-code" }, "5"), auth.firstSetup({ ...who, email: "b@example.test", token: "test-setup-code" }, "5")]);
    expect(two.filter((r) => r.ok)).toHaveLength(1);
    expect(await auth.needsSetup()).toBe(false);
  });
  it("makes staff turn on two-step sign-in and then asks for it", async () => {
    const u = await make("DOCTOR"), s = await auth.startSession(u, false, null);
    expect((await auth.readSession(s.token))?.stage).toBe("SET_UP_CODE");
    const secret = await auth.beginMfa(u);
    let me = await get(u.email);
    expect(me.mfaSecret).not.toContain(secret);
    expect(open(me.mfaSecret!)).toBe(secret);
    const hash = (await auth.readSession(s.token))!.session.tokenHash;
    const done = await auth.finishMfa(me, hash, totp(secret, stepNow()));
    expect(done.ok).toBe(true);
    expect((await auth.readSession(s.token))?.stage).toBe("READY");
    me = await get(u.email);
    const s2 = await auth.startSession(me, false, null), r2 = (await auth.readSession(s2.token))!;
    expect(r2.stage).toBe("CODE");
    expect((await auth.passCode(me, r2.session.tokenHash, "000000")).ok).toBe(false);
    const code = done.ok ? done.codes[0] : "";
    expect((await auth.passCode(me, r2.session.tokenHash, code)).ok).toBe(true);
    expect((await auth.passCode(me, r2.session.tokenHash, code)).ok).toBe(false);
    expect((await db.select().from(recoveryCodes).where(eq(recoveryCodes.userId, u.id))).every((c) => !code.includes(c.codeHash))).toBe(true);
  });
  it("stops anyone raising access beyond their own", async () => {
    const platform = await make("PLATFORM_ADMIN"), doctor = await make("DOCTOR"), sup = await make("SUPER_ADMIN");
    expect((await auth.inviteStaff(platform, { name: "N", email: "n@example.test", role: "SUPER_ADMIN" })).ok).toBe(false);
    expect((await auth.inviteStaff(doctor, { name: "N", email: "n@example.test", role: "SUPPORT" })).ok).toBe(false);
    expect((await auth.changeRole(platform, platform.id, "SUPER_ADMIN")).ok).toBe(false);
    expect((await auth.changeRole(platform, sup.id, "SUPPORT")).ok).toBe(false);
    expect((await auth.setSuspended(platform, sup.id, true)).ok).toBe(false);
    expect((await auth.inviteStaff(platform, { name: "Nurse", email: "nurse@example.test", role: "SPECIALIST_NURSE" })).ok).toBe(true);
    expect((await auth.setPassword(tokenFrom("nurse@example.test"), PW)).ok).toBe(true);
  });
  it("ends a suspended person's session at once", async () => {
    const admin = await make("SUPER_ADMIN"), d = await make("DOCTOR"), s = await auth.startSession(d, true, null);
    expect((await auth.setSuspended(admin, d.id, true)).ok).toBe(true);
    expect(await auth.readSession(s.token)).toBeNull();
  });
});

describe("who can open a medical record", () => {
  it("only the patient and verified, currently assigned clinicians", async () => {
    const [sp] = await db.select().from(specialties).limit(1);
    const p = await make("PATIENT"), other = await make("PATIENT"), d = await make("DOCTOR");
    expect(await canOpenRecord(p, p.id)).toBe(true);
    expect(await canOpenRecord(other, p.id)).toBe(false);
    for (const r of Object.keys(ROLES) as Role[]) if (r !== "PATIENT") expect(await canOpenRecord(await make(r), p.id), r).toBe(false);
    const [c] = await db.insert(careAssignments).values({ patientId: p.id, practitionerId: d.id, specialtyId: sp.id }).returning();
    await db.insert(practitioners).values({ userId: d.id, profession: "Urologist", registrationBody: "Test", registrationNumber: "T-1" });
    expect(await canOpenRecord(d, p.id), "not verified").toBe(false);
    await db.update(practitioners).set({ verifiedAt: new Date() }).where(eq(practitioners.userId, d.id));
    expect(await canOpenRecord(d, p.id)).toBe(true);
    expect(await canOpenRecord(d, other.id)).toBe(false);

    // the same rule holds in search
    for (const x of [p, other]) await db.insert(searchDocuments).values({ id: `record:${x.id}`, kind: "record", title: "Zebrafinch scan", summary: "", body: "", url: "/", visibility: "PATIENT", patientId: x.id });
    const sees = async (v: Parameters<typeof search>[1]) => (await search("zebrafinch", v)).map((h) => h.id);
    expect(await sees(null)).toEqual([]);
    expect(await sees(p)).toEqual([`record:${p.id}`]);
    expect(await sees(d)).toEqual([`record:${p.id}`]);
    expect(await sees(await make("SUPER_ADMIN"))).toEqual([]);

    await db.update(careAssignments).set({ endedAt: new Date() }).where(eq(careAssignments.id, c.id));
    expect(await canOpenRecord(d, p.id), "assignment ended").toBe(false);
    expect(await sees(d)).toEqual([]);
  });
  it("gives no administrator a records permission", () => {
    for (const r of ["SUPER_ADMIN", "PLATFORM_ADMIN", "CLINICAL_ADMIN", "COORDINATOR", "SUPPORT"] as Role[]) expect(can(r, "records.view_assigned")).toBe(false);
    expect(manageableRoles("PATIENT")).toEqual([]);
    expect(Object.keys(PERMISSIONS).some((p) => can("PATIENT", p as keyof typeof PERMISSIONS))).toBe(false);
  });
});

describe("activity log", () => {
  it("cannot be changed or deleted", async () => {
    await expect(db.delete(auditLog)).rejects.toThrow();
    await expect(db.update(auditLog).set({ action: "x" })).rejects.toThrow();
  });
});

describe("search", () => {
  const top = async (q: string) => (await search(q, null))[0]?.url;
  it.each([
    ["breast lump", "#questions|/breast-cancer/symptoms"], ["psa", "/prostate-cancer/psa-test"], ["gleason score", "gleason"],
    ["HER2", "her2"], ["what does HER2 mean", "her2|biomarkers"], ["is my raised PSA cancer", "#questions|psa"], ["trouble peeing at night", "/prostate-cancer/symptoms"],
    ["mamogram", "mammogram"], ["prostrate symptoms", "/prostate-cancer/symptoms"], ["chemo", "treatment|chemotherapy"], ["who can see my information", "#questions"],
  ])("finds %s", async (q, want) => { expect(await top(q)).toMatch(new RegExp(want, "i")); });
  it("puts the symptoms page near the top for a lump", async () => {
    expect((await search("breast lump", null)).slice(0, 4).map((h) => h.url)).toContain("/breast-cancer/symptoms");
  });
  it("suggests a correction", async () => { expect(await didYouMean("mamogram")).toBe("mammogram"); });
  it("survives hostile and empty input", async () => {
    for (const q of ["", "   ", "'); drop table users;--", "a & | ! <-> :*", "%%%", "\\", "x".repeat(5000)]) await expect(search(q, null)).resolves.toBeInstanceOf(Array);
    expect(await get("ama@example.test")).toBeTruthy();
  });
  it("hides staff and patient names from the public and from clinicians", async () => {
    expect((await search("ama test", null)).some((h) => h.kind === "person")).toBe(false);
    expect((await search("ama test", await make("DOCTOR"))).some((h) => h.kind === "person")).toBe(false);
    expect((await search("ama test", await make("COORDINATOR"))).some((h) => h.kind === "person")).toBe(true);
  });
  it("drops search words that could identify someone", () => {
    expect(safeSearchTerm("Breast Lump")).toBe("breast lump");
    for (const q of ["ama@example.test", "0244 123 456", "my name is Ama", "Dr Mensah", "i found a lump in my left breast yesterday"]) expect(safeSearchTerm(q)).toBeNull();
  });
});
