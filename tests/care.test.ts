import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "@/db";
import { appointments, availability, careAssignments, practitioners, specialties, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { eq } from "drizzle-orm";
import type { Answers } from "@/content/assessment";
import { decide } from "@/server/assess/engine";
import { explain, practice, scrub, unsafe } from "@/server/assess/explain";
import { openSlots, slotOpen } from "@/server/booking";
import { canOpenRecord } from "@/server/records";
import { intentOf, search, suggest } from "@/server/search";
import type { Role } from "@/server/permissions";

const base: Answers = { age: 40, sex: "female", symptoms: [], emergencies: [], smoking: "never", alcohol: "none", family: [], conditions: [], story: "" };
const ask = (o: Partial<Answers>) => ({ ...base, ...o });
const make = async (role: Role) => (await db.insert(users).values({ email: `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}@example.test`, name: `Test ${role}`, role, emailVerifiedAt: new Date() }).returning())[0];

beforeAll(async () => {
  await sql`drop schema public cascade`; await sql`create schema public`; await sql`drop schema if exists drizzle cascade`;
  await migrate(db, { migrationsFolder: "drizzle" });
  await seed();
});
afterAll(() => sql.end());

describe("symptom check safety rules", () => {
  it("sends any emergency sign straight to emergency care", () => {
    expect(decide(ask({ emergencies: ["e_chest"] })).urgency).toBe("EMERGENCY");
  });
  it("treats bleeding after the menopause as urgent", () => {
    const r = decide(ask({ age: 58, menopause: true, symptoms: [{ id: "postmeno_bleeding", duration: "days", worse: false }] }));
    expect(r.urgency).toBe("URGENT");
    expect(r.investigate.map((i) => i.slug)).toContain("womb-cancer");
  });
  it("keeps a short, mild symptom routine or soon, never urgent", () => {
    expect(["ROUTINE", "SOON"]).toContain(decide(ask({ age: 25, symptoms: [{ id: "tiredness", duration: "days", worse: false }] })).urgency);
  });
  it("gives nothing to investigate when there are no symptoms", () => {
    const r = decide(ask({}));
    expect(r.urgency).toBe("ROUTINE");
    expect(r.investigate).toHaveLength(0);
  });
  it("never lists a test that confirms or stages cancer as a next step", () => {
    const r = decide(ask({ age: 60, sex: "male", symptoms: [{ id: "urine_flow", duration: "months", worse: true }, { id: "urine_blood", duration: "days", worse: false }] }));
    expect(r.tests.join(" ")).not.toMatch(/biopsy|stage/i);
  });
});

describe("guideline match and limits", () => {
  it("calls a guideline-level urgent pattern a strong match, and never a percentage", () => {
    const r = decide(ask({ age: 58, menopause: true, symptoms: [{ id: "postmeno_bleeding", duration: "days", worse: false }], story: "bleeding" }));
    expect(r.confidence.level).toBe("strong");
    expect(JSON.stringify(r.confidence)).not.toMatch(/%|percent|chance of having/i);
  });
  it("shows no match when nothing is reported, and always lists limits and the guidelines", () => {
    const r = decide(ask({}));
    expect(r.confidence.level).toBe("none");
    expect(r.limitations.join(" ")).toMatch(/Only a qualified doctor/);
    expect(r.cite).toEqual(expect.arrayContaining(["nice-ng12", "who-early-diagnosis"]));
  });
  it("lowers confidence when key answers are missing", () => {
    const full = decide(ask({ age: 60, sex: "male", symptoms: [{ id: "urine_blood", duration: "days", worse: false }], story: "blood in urine" }));
    const thin = decide(ask({ age: 60, sex: "not_said", symptoms: [{ id: "urine_blood", duration: "days", worse: false }], story: "" }));
    expect(["strong", "moderate", "limited"].indexOf(thin.confidence.level)).toBeGreaterThanOrEqual(["strong", "moderate", "limited"].indexOf(full.confidence.level));
  });
});

describe("hospital finder", () => {
  let server: Server, hits = 0;
  beforeAll(async () => {
    server = createServer((req, res) => {
      hits++; let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
        res.setHeader("content-type", "application/json");
        if (req.url?.startsWith("/search")) return res.end(JSON.stringify([{ display_name: "Ho, Volta Region, Ghana", lat: "6.6008", lon: "0.4713" }]));
        res.end(JSON.stringify({ elements: [
          { type: "node", id: 1, lat: 5.61, lon: -0.19, tags: { amenity: "hospital", name: "Test Teaching Hospital", emergency: "yes", "operator:type": "government", phone: "+233 30 000 0000", "healthcare:speciality": "oncology;general" } },
          { type: "way", id: 2, center: { lat: 5.70, lon: -0.20 }, tags: { amenity: "clinic", name: "Far Clinic", "operator:type": "private" } },
          { type: "node", id: 3, lat: 5.605, lon: -0.188, tags: { amenity: "clinic" } },
          { type: "node", id: 4, lat: 5.6051, lon: -0.1881, tags: { amenity: "clinic", name: "test teaching hospital" } },
        ] }));
      });
    });
    await new Promise<void>((r) => server.listen(0, r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    process.env.OVERPASS_URL = `${base}/api/interpreter`; process.env.NOMINATIM_URL = base;
  });
  afterAll(() => { server.close(); delete process.env.OVERPASS_URL; delete process.env.NOMINATIM_URL; });
  it("lists named places nearest first, with services, and drops duplicates and unnamed ones", async () => {
    const { nearby } = await import("@/server/places");
    const l = (await nearby(5.6037, -0.187))!;
    expect(l.map((f) => f.name)).toEqual(["Test Teaching Hospital", "Far Clinic"]);
    expect(l[0]).toMatchObject({ ownership: "Public", emergency: true, cancer: true, kind: "Hospital" });
    expect(l[0].services).toEqual(expect.arrayContaining(["Cancer care", "Emergency"]));
    expect(l[1].km).toBeGreaterThan(l[0].km);
  });
  it("caches the same area instead of asking again", async () => {
    const { nearby } = await import("@/server/places");
    const before = hits; await nearby(5.6037, -0.187); expect(hits).toBe(before);
  });
  it("finds a typed place in Ghana and refuses nonsense coordinates", async () => {
    const { geocode, nearby } = await import("@/server/places");
    expect((await geocode("Ho"))![0]).toMatchObject({ lat: 6.6008, lng: 0.4713 });
    expect(await nearby(200, 0)).toBeNull();
  });
});

describe("AI explanations", () => {
  it("spots wording that would diagnose, give odds or promise outcomes", () => {
    for (const t of ["You have cancer.", "There is a 70% chance this is cancer", "You definitely do not have cancer", "This is breast cancer"]) expect(unsafe(t), t).toBe(true);
    for (const t of ["These symptoms are usually caused by something else, but a doctor should check them.", "You have a family history of breast cancer, so tell your doctor.", "You have had a cervical screening test before."]) expect(unsafe(t), t).toBe(false);
  });
  it("removes contact details from the person's own words", () => {
    const s = scrub("Call me on 024 123 4567 or kofi@example.com");
    expect(s).not.toMatch(/024|kofi@/);
  });

  let server: Server, reply = "";
  const answers = ask({ age: 58, menopause: true, symptoms: [{ id: "bloating", duration: "months", worse: true }] });
  beforeAll(async () => {
    server = createServer((req, res) => { req.resume(); req.on("end", () => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ model: "stand-in", choices: [{ message: { content: reply } }] })); }); });
    await new Promise<void>((r) => server.listen(0, r));
    process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    process.env.OPENAI_API_KEY = "test-key-not-real";
  });
  afterAll(() => { server.close(); delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_BASE_URL; });
  const body = (summary: string, cite: string[]) => JSON.stringify({ summary, warningSigns: [], possibleCauses: [], riskFactors: [], toInvestigate: [], nextSteps: ["Book a visit"], questions: [], cite });

  it("uses a safe AI answer, keeps the fixed first step and drops made-up sources", async () => {
    reply = body("Bloating that lasts can have many causes. A doctor should check it.", ["nhs-ovarian", "made-up-source"]);
    const e = decide(answers), r = await explain(answers, e);
    expect(r.mode).toBe("ai");
    expect(r.text.cite).not.toContain("made-up-source");
    expect(r.text.nextSteps[0]).toBe(practice(answers, e).nextSteps[0]);
  });
  it("throws away an AI answer that diagnoses", async () => {
    reply = body("You have ovarian cancer.", ["nhs-ovarian"]);
    const r = await explain(answers, decide(answers));
    expect(r.mode).toBe("practice");
    expect(JSON.stringify(r.text)).not.toMatch(/you have ovarian cancer/i);
  });
  it("never asks the AI about an emergency", async () => {
    reply = body("Fine", []);
    expect((await explain(ask({ emergencies: ["e_breath"] }), decide(ask({ emergencies: ["e_breath"] })))).mode).toBe("practice");
  });
  it("falls back when the AI sends nonsense", async () => {
    reply = "not json";
    expect((await explain(answers, decide(answers))).mode).toBe("practice");
  });
});

describe("appointments", () => {
  let doctor: typeof users.$inferSelect, patient: typeof users.$inferSelect;
  beforeAll(async () => {
    doctor = await make("DOCTOR"); patient = await make("PATIENT");
    await db.insert(practitioners).values({ userId: doctor.id, profession: "Oncologist", registrationBody: "MDC", registrationNumber: "T1", verifiedAt: new Date(), published: true, bio: "Test", cancers: ["breast-cancer"], offersVirtual: true, offersInPerson: false });
    await db.insert(availability).values([0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ practitionerId: doctor.id, weekday, startMin: 0, endMin: 1440 - 30, slotMin: 30, mode: "BOTH" as const })));
  });
  it("offers slots from two hours ahead, only in the modes the doctor offers", async () => {
    const now = Date.now(), s = await openSlots(doctor.id, 2, now);
    expect(s.length).toBeGreaterThan(40);
    expect(Date.parse(s[0].start)).toBeGreaterThanOrEqual(now + 2 * 3_600_000);
    expect(s.every((x) => x.modes.length === 1 && x.modes[0] === "VIRTUAL")).toBe(true);
  });
  it("refuses a second booking for the same time, and hides the taken slot", async () => {
    const [slot] = await openSlots(doctor.id, 2), start = new Date(slot.start), end = new Date(slot.end);
    await db.insert(appointments).values({ patientId: patient.id, practitionerId: doctor.id, startsAt: start, endsAt: end, mode: "VIRTUAL" });
    const other = await make("PATIENT");
    await expect(db.insert(appointments).values({ patientId: other.id, practitionerId: doctor.id, startsAt: start, endsAt: end, mode: "VIRTUAL" })).rejects.toThrow();
    expect(await slotOpen(doctor.id, start, "VIRTUAL")).toBeFalsy();
  });
  it("frees the slot again when the booking is cancelled", async () => {
    const [a] = await db.select().from(appointments).where(eq(appointments.patientId, patient.id));
    await db.update(appointments).set({ status: "CANCELLED" }).where(eq(appointments.id, a.id));
    expect(await slotOpen(doctor.id, a.startsAt, "VIRTUAL")).toBeTruthy();
  });
  it("a booking alone does not open the record; sharing (an assignment) does", async () => {
    expect(await canOpenRecord(doctor, patient.id)).toBe(false);
    const [sp] = await db.select().from(specialties).where(eq(specialties.slug, "general"));
    await db.insert(careAssignments).values({ patientId: patient.id, practitionerId: doctor.id, specialtyId: sp.id, assignedBy: patient.id });
    expect(await canOpenRecord(doctor, patient.id)).toBe(true);
  });
});

describe("cancer search", () => {
  it("understands what kind of question is asked", () => {
    expect(intentOf("what are the symptoms of liver cancer")).toBeTruthy();
  });
  it("takes American spellings", async () => {
    expect((await search("esophageal cancer", null))[0].url).toBe("/knowledge/oesophageal-cancer");
  });
  it("answers a definition question with the dictionary", async () => {
    expect((await search("what is a biopsy", null))[0].url).toBe("/dictionary/biopsy");
  });
  it("completes words as they are typed", async () => {
    expect((await suggest("leuk")).map((x) => x.text).join(" ")).toMatch(/Leukaemia/i);
  });
});
