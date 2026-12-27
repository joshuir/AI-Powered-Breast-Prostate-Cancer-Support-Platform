import "server-only";
import { inArray, or } from "drizzle-orm";
import { accountsOpen, db, demoOn } from "@/db";
import { appointments, assessments, availability, careAssignments, clinicalNotes, consents, conversations, documentParts, documents, documentReviews, followUps, messages, notifications, photos, practitioners, profiles, reminderPrefs, reminders, specialties, users } from "@/db/schema";
import * as files from "@/content/demo/files";
import type { Answers } from "@/content/assessment";
import type { Health } from "@/content/records";
import { decide } from "./assess/engine";
import { practiceScan } from "@/content/demo/scan";
import { sealBytes } from "./files";
import { practice } from "./assess/explain";
import { seal } from "./auth/crypto";
import { planReminders } from "./reminders";

/**
 * Fictional accounts that show what the platform does.
 *
 * Two can sign in anywhere: a patient and a doctor. A content manager can sign in only where there is no real
 * database (`accountsOpen` is false), because that role can change the public pages.
 * The rest only fill the lists. `users.demo` keeps them apart from real people:
 *  - demo doctors are listed and bookable only for demo patients, and real doctors only for everyone else
 *  - canOpenRecord refuses any mix of demo and real
 *  - nothing is emailed to them, and their password and sign-in settings cannot be changed on the site
 *  - they need no two-step code, because they can never reach a real record
 * They stop working when SITE_INDEXABLE is "true" (launch) or DEMO_ACCOUNTS is "off".
 *
 * Only the password hashes are here. The passwords were given to the owner. To change one, replace its hash
 * (hashPassword in src/server/auth/crypto.ts).
 */
const id = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const isSeeded = (x: string) => x.startsWith("d0000000-0000-4000-8000-");
export const DEMO = { patient: id(1), doctor: id(2), radiologist: id(3), manager: id(8) };
const HASH = {
  patient: "scrypt$L5yHRnEILxS+RCecWX+7qA==$1wvbRHsivv+CzL95obuDJe6PlwsYQBz3z8pqXY0y5uk=",
  doctor: "scrypt$otF3gHPnwIgBD0gYDDBDGA==$PVtR5ZX0QEljgFYtNNf7KvvashsSvN+StDAby2U6g5Y=",
  manager: "scrypt$Pyx8CjilFFx1LmS+SnAQew==$uK/69wpbDfh2UvjR1OtMopgJTSCN8QcRtP2yQrKGbiY=",
};
const PEOPLE = [
  { id: DEMO.patient, name: "Ama Owusu", email: "patient@anidaso.example", role: "PATIENT" as const, passwordHash: HASH.patient },
  { id: DEMO.doctor, name: "Kwame Boateng", email: "doctor@anidaso.example", role: "DOCTOR" as const, passwordHash: HASH.doctor },
  { id: DEMO.radiologist, name: "Efua Sarpong", email: "radiologist@anidaso.example", role: "RADIOLOGIST" as const, passwordHash: null },
  { id: id(4), name: "Esi Quaye", email: "esi@anidaso.example", role: "PATIENT" as const, passwordHash: null },
  { id: id(5), name: "Yaw Darko", email: "yaw@anidaso.example", role: "PATIENT" as const, passwordHash: null },
  { id: id(6), name: "Akosua Frimpong", email: "akosua@anidaso.example", role: "PATIENT" as const, passwordHash: null },
  { id: id(7), name: "Kojo Antwi", email: "kojo@anidaso.example", role: "PATIENT" as const, passwordHash: null },
  ...(accountsOpen ? [] : [{ id: DEMO.manager, name: "Naa Lamptey", email: "manager@anidaso.example", role: "CLINICAL_ADMIN" as const, passwordHash: HASH.manager }]),
];
const [ama, kwame, efua, esi, yaw, akosua, kojo] = PEOPLE.map((p) => p.id);

const H = 3_600_000, DAY = 24 * H, HALF = H / 2;
const base: Answers = { age: 47, sex: "female", symptoms: [], emergencies: [], smoking: "never", alcohol: "none", family: [], conditions: [], story: "" };
const HEALTH: Health = {
  symptoms: "A small lump in my left breast that I first noticed about four weeks ago. It does not hurt.", conditions: "High blood pressure since 2019. Two pregnancies.", diagnoses: "None", treatments: "None for cancer",
  medications: "Amlodipine 5 mg once a day", allergies: "Penicillin: rash", family: "My aunt had breast cancer at 55", investigations: "Breast ultrasound and full blood count this month",
  smoking: "never", alcohol: "none", activity: "some", heightCm: "164", weightKg: "68",
};

/** Puts the demo people and their sample records back to the start, with dates counted from today. */
export async function resetDemo() {
  const now = Date.now(), ids = PEOPLE.map((p) => p.id);
  const midnight = Math.floor(now / DAY) * DAY; // Accra is UTC all year
  const on = (days: number, hour: number, min = 0) => new Date(midnight + days * DAY + hour * H + min * 60_000);
  const ago = (days: number, hours = 0) => new Date(now - days * DAY - hours * H), iso = (d: Date) => d.toISOString().slice(0, 10);
  const next = (t: number) => Math.ceil(t / HALF) * HALF;
  const soon = new Date(next(now + 35 * 60_000)); // starts in about an hour, so a reminder is waiting
  const same = new Date(next(now + 23 * H)), hour = same.getUTCHours();
  const tomorrow = hour >= 8 && hour <= 16 ? same : on(1, 10);
  const upcoming: string[] = [];

  await db.transaction(async (tx) => {
    for (const p of PEOPLE) {
      const row = { ...p, status: "ACTIVE" as const, demo: true, emailVerifiedAt: ago(60), createdAt: ago(60), mfaSecret: null, mfaEnabledAt: null, mfaLastStep: null };
      await tx.insert(users).values(row).onConflictDoUpdate({ target: users.id, set: row });
    }
    await tx.delete(conversations).where(or(inArray(conversations.patientId, ids), inArray(conversations.practitionerId, ids)));
    await tx.delete(documents).where(inArray(documents.patientId, ids));
    await tx.delete(clinicalNotes).where(inArray(clinicalNotes.patientId, ids));
    await tx.delete(followUps).where(inArray(followUps.patientId, ids));
    await tx.delete(assessments).where(inArray(assessments.patientId, ids));
    await tx.delete(appointments).where(or(inArray(appointments.patientId, ids), inArray(appointments.practitionerId, ids)));
    await tx.delete(careAssignments).where(or(inArray(careAssignments.patientId, ids), inArray(careAssignments.practitionerId, ids)));
    for (const t of [notifications, consents, profiles, photos, reminderPrefs] as const) await tx.delete(t).where(inArray(t.userId, ids));
    await tx.delete(availability).where(inArray(availability.practitionerId, ids));

    const doctor = (o: Partial<typeof practitioners.$inferInsert> & { userId: string; profession: string; registrationNumber: string }) => ({ registrationBody: "Demo register (fictional)", verifiedAt: ago(58), verifiedBy: null, title: "Dr", published: true, offersVirtual: true, offersInPerson: true, location: "Demo Cancer Centre, Accra", affiliations: ["Demo Cancer Centre, Accra"], ...o });
    for (const d of [
      doctor({ userId: kwame, profession: "Consultant clinical oncologist", registrationNumber: "DEMO-0001", bio: "I look after people with breast and prostate cancer, from the first tests to life after treatment. I explain each step in plain words and I like families to join the conversation.", qualifications: "MBChB, FWACS, MSc Clinical Oncology", certifications: ["Fellow of the West African College of Surgeons, 2014", "Certificate in Breast Oncology, 2017", "Good Clinical Practice, renewed 2026"], cancers: ["breast-cancer", "prostate-cancer"], languages: ["English", "Twi", "Ga"], experienceYears: 14 }),
      doctor({ userId: efua, profession: "Consultant radiologist", registrationNumber: "DEMO-0002", bio: "I read mammograms, ultrasound and MRI scans, and I explain what they show and what they cannot show.", qualifications: "MBChB, FGCP (Radiology)", certifications: ["Breast Imaging Fellowship, 2018"], cancers: ["breast-cancer"], languages: ["English", "Twi"], experienceYears: 10, offersVirtual: false }),
    ]) await tx.insert(practitioners).values(d).onConflictDoUpdate({ target: practitioners.userId, set: d });
    await tx.insert(availability).values([1, 2, 3, 4, 5, 6].flatMap((weekday) => [{ practitionerId: kwame, weekday, startMin: 480, endMin: weekday === 6 ? 720 : 1020, slotMin: 30, mode: "BOTH" }, ...(weekday < 6 ? [{ practitionerId: efua, weekday, startMin: 540, endMin: 780, slotMin: 30, mode: "IN_PERSON" }] : [])]));
    await tx.insert(photos).values([{ userId: ama, data: seal(files.patient) }, { userId: kwame, data: seal(files.doctor) }, { userId: efua, data: seal(files.radiologist) }]);

    await tx.insert(consents).values(ids.flatMap((userId) => ["terms", "health_data"].map((kind) => ({ userId, kind, version: "demo", givenAt: ago(60) }))));
    await tx.insert(profiles).values([
      { userId: ama, dateOfBirth: "1979-05-14", sex: "female", phone: "+233 00 000 0000", region: "Accra", health: seal(JSON.stringify(HEALTH)), healthUpdatedAt: ago(9) },
      { userId: esi, dateOfBirth: "1968-02-03", sex: "female", region: "Tema" }, { userId: yaw, dateOfBirth: "1960-09-21", sex: "male", region: "Kumasi" },
      { userId: akosua, dateOfBirth: "1992-11-30", sex: "female", region: "Cape Coast" }, { userId: kojo, dateOfBirth: "1966-07-08", sex: "male", region: "Ho" },
    ]);
    const spec = new Map((await tx.select({ id: specialties.id, slug: specialties.slug }).from(specialties)).map((s) => [s.slug, s.id]));
    await tx.insert(careAssignments).values([[ama, kwame, "breast-cancer", 24], [ama, efua, "breast-cancer", 16], [esi, kwame, "breast-cancer", 40], [yaw, kwame, "prostate-cancer", 33], [akosua, kwame, "breast-cancer", 12], [kojo, kwame, "prostate-cancer", 5]].map(([patientId, practitionerId, s, d], i) => ({ id: id(100 + i), patientId: String(patientId), practitionerId: String(practitionerId), specialtyId: spec.get(String(s))!, assignedBy: String(patientId), startedAt: ago(Number(d)) })));

    const check = (n: number, patientId: string, a: Partial<Answers>, createdAt: Date, review?: string) => {
      const answers = { ...base, ...a }, engine = decide(answers);
      return { id: id(200 + n), patientId, urgency: engine.urgency, mode: "practice", sealed: seal(JSON.stringify({ answers, engine, text: practice(answers, engine) })), createdAt, ...(review ? { reviewedBy: kwame, reviewedAt: new Date(createdAt.getTime() + 5 * H), reviewNote: seal(review) } : {}) };
    };
    await tx.insert(assessments).values([
      check(1, ama, { symptoms: [{ id: "breast_lump", duration: "month", worse: false }], family: ["other"], story: "I found a small lump on the left side while washing." }, ago(25), "Thank you, Ama. A new breast lump should always be examined. Please book a visit with me, and I will arrange an ultrasound. Most lumps turn out to be harmless, but we need to check."),
      check(2, ama, { symptoms: [{ id: "tiredness", duration: "weeks", worse: false }], story: "More tired than usual these last two weeks." }, ago(1, 3)),
      check(3, yaw, { age: 66, sex: "male", symptoms: [{ id: "urine_flow", duration: "months", worse: true }] }, ago(2)),
      check(4, kojo, { age: 60, sex: "male", symptoms: [{ id: "urine_blood", duration: "days", worse: false }] }, ago(0, 6)),
    ]);

    const doc = (n: number, kind: string, name: string, mime: string, data: string, bodyPart: string, study: number, added: number, note = "") => ({ id: id(300 + n), patientId: ama, uploadedBy: ama, kind, name, mime, size: Buffer.from(data, "base64").length, data: seal(data), bodyPart, studyDate: iso(ago(study)), createdAt: ago(added), note });
    await tx.insert(documents).values([
      doc(1, "Ultrasound", "sample-ultrasound.jpg", "image/jpeg", files.ultrasound, "left breast", 15, 14, "From my visit to the centre"),
      doc(2, "Blood or laboratory test", "sample-blood-test.pdf", "application/pdf", files.bloodTest, "", 10, 9),
      doc(3, "Mammogram", "sample-mammogram.jpg", "image/jpeg", files.mammogram, "left breast", 3, 2, "The new scan you asked for"),
    ]);
    const scan = practiceScan();
    await tx.insert(documents).values({ id: id(304), patientId: ama, uploadedBy: efua, kind: "MRI scan", name: "practice-scan.dcm", mime: "application/dicom", size: scan.length, data: "", bodyPart: "practice shapes", studyDate: iso(ago(6)), createdAt: ago(5), note: "Drawn by computer to try the scan viewer. It does not show a person." });
    await tx.insert(documentParts).values({ documentId: id(304), n: 0, size: scan.length, data: sealBytes(scan) });
    await tx.insert(documentReviews).values({ id: id(320), documentId: id(301), authorId: efua, createdAt: ago(12), body: seal("The ultrasound shows one smooth, well-defined area. This pattern is usually harmless, but Dr Boateng and I would like a mammogram to be sure. I have marked the area."), marks: seal(JSON.stringify([{ x: 0.54, y: 0.49, label: "Smooth area to compare with the mammogram" }])) });

    const appt = (n: number, patientId: string, practitionerId: string, startsAt: Date, mode: "VIRTUAL" | "IN_PERSON", status: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "MISSED", reason: string, o: { createdAt?: Date; videoLink?: string; cancelReason?: string } = {}) => {
      if (status === "CONFIRMED") upcoming.push(id(400 + n));
      return { id: id(400 + n), patientId, practitionerId, startsAt, endsAt: new Date(startsAt.getTime() + HALF), mode, status, reason: seal(reason), location: mode === "IN_PERSON" ? "Demo Cancer Centre, Accra" : "", createdAt: ago(3), ...o };
    };
    const rows = [
      appt(1, ama, kwame, on(-21, 10), "IN_PERSON", "COMPLETED", "First visit about the lump", { createdAt: ago(24) }),
      appt(2, ama, efua, on(-15, 11), "IN_PERSON", "COMPLETED", "Breast ultrasound", { createdAt: ago(18) }),
      appt(3, ama, kwame, on(-7, 14), "VIRTUAL", "COMPLETED", "Talk about the ultrasound", { createdAt: ago(12) }),
      appt(4, ama, kwame, on(-10, 9), "VIRTUAL", "CANCELLED", "Follow-up call", { createdAt: ago(13), cancelReason: "Rescheduled" }),
      appt(5, ama, kwame, tomorrow, "VIRTUAL", "CONFIRMED", "Go through the mammogram together"),
      appt(6, ama, efua, on(9, 11), "IN_PERSON", "CONFIRMED", "Repeat scan if needed", { createdAt: ago(1) }),
      appt(7, esi, kwame, soon, "IN_PERSON", "CONFIRMED", "Six-month check", { createdAt: ago(5) }),
      appt(8, esi, kwame, on(-28, 9, 30), "VIRTUAL", "COMPLETED", "Results of last scan", { createdAt: ago(35) }),
      appt(9, yaw, kwame, on(2, 9), "IN_PERSON", "CONFIRMED", "Discuss PSA result", { createdAt: ago(0, 4) }),
      appt(10, yaw, kwame, on(-9, 15), "VIRTUAL", "MISSED", "First consultation", { createdAt: ago(15) }),
      appt(11, kojo, kwame, on(3, 11, 30), "VIRTUAL", "CONFIRMED", "Blood in urine", { createdAt: ago(0, 5) }),
      appt(12, akosua, kwame, on(6, 10), "IN_PERSON", "CONFIRMED", "Family history of breast cancer", { createdAt: ago(1, 6) }),
      appt(13, akosua, kwame, on(-4, 13), "VIRTUAL", "COMPLETED", "Introduction", { createdAt: ago(9) }),
      ...[[14, yaw, 8, "Questions before the visit"], [15, akosua, 15, "Genetic counselling referral"]].flatMap(([n, who, h, why]) => { const t = on(0, Number(h)); return Math.abs(+t - +soon) < H || Math.abs(+t - now) < H ? [] : [appt(Number(n), String(who), kwame, t, "VIRTUAL", +t < now ? "COMPLETED" : "CONFIRMED", String(why))]; }),
    ];
    await tx.insert(appointments).values(rows);

    await tx.insert(clinicalNotes).values([
      { patientId: ama, authorId: kwame, shared: true, body: seal("We talked through your ultrasound. The area looks smooth, which is reassuring. A mammogram will give us a clearer picture. Keep taking your blood pressure medicine as usual."), createdAt: on(-7, 15) },
      { patientId: ama, authorId: kwame, shared: true, body: seal("First visit. I examined both breasts and felt a small, movable lump on the left. I have asked for an ultrasound within a week."), createdAt: on(-21, 11) },
      { patientId: ama, authorId: kwame, shared: false, body: seal("If the mammogram is unclear, arrange a core biopsy and discuss at the team meeting."), createdAt: on(-7, 15, 10) },
    ]);
    await tx.insert(followUps).values([
      { patientId: ama, createdBy: kwame, title: "Have a mammogram", detail: "Upload the images before our call", dueOn: iso(ago(1)), doneAt: ago(2), createdAt: ago(7) },
      { patientId: ama, createdBy: kwame, title: "Write down your questions for the call", detail: "Bring a relative if you like", dueOn: iso(tomorrow), createdAt: ago(2) },
      { patientId: yaw, createdBy: kwame, title: "Repeat PSA blood test", dueOn: iso(on(1, 0)), createdAt: ago(8) },
    ]);
    const talk = async (n: number, patientId: string, practitionerId: string, lines: [string, string, Date, boolean][]) => { // who, text, when, read
      await tx.insert(conversations).values({ id: id(500 + n), patientId, practitionerId, lastAt: lines.at(-1)![2], createdAt: lines[0][2] });
      await tx.insert(messages).values(lines.map(([authorId, body, createdAt, read]) => ({ conversationId: id(500 + n), authorId, body: seal(body), createdAt, readAt: read ? new Date(+createdAt + H) : null })));
    };
    await talk(1, ama, kwame, [
      [ama, "Good morning Doctor. Should I stop my blood pressure tablets before the mammogram?", ago(4, 3), true],
      [kwame, "Good morning Ama. No, please take them as usual. On the day, do not use deodorant or powder, because it can show up on the picture.", ago(4, 1), true],
      [ama, "Thank you. I have added the mammogram to my documents.", ago(2), true],
      [kwame, "I can see it, thank you. We will go through it together on our call. Please write down any questions.", ago(1, 2), false],
    ]);
    await talk(2, yaw, kwame, [[yaw, "Doctor, do I need to fast before the PSA blood test?", ago(0, 7), false]]);
    await tx.insert(notifications).values([
      { userId: ama, title: "A doctor reviewed your document", body: "Dr Efua Sarpong left feedback on your ultrasound.", url: `/account/documents/${id(301)}/view`, createdAt: ago(12), readAt: ago(11) },
      { userId: ama, title: "Your next visit is online", body: "The video room opens on your Appointments page.", url: "/account/appointments", createdAt: ago(1) },
      { userId: kwame, title: "A patient shared a document", body: "Ama Owusu added a mammogram to their record.", url: `/clinic/patients/${ama}#documents`, createdAt: ago(2), readAt: ago(1) },
      { userId: kwame, title: "New appointment booked", body: "A patient booked an in-person appointment.", url: "/clinic/appointments", createdAt: ago(0, 4) },
    ]);
  });
  for (const a of upcoming) await planReminders(a);
  // Two reminders are due right away, so both sides can see one arrive.
  const due = new Date(now - 1000), rows: (typeof reminders.$inferInsert)[] = [ama, kwame].filter(() => +tomorrow - now <= DAY).map((userId) => ({ appointmentId: id(405), userId, minutes: 1440, dueAt: due }));
  rows.push({ appointmentId: id(407), userId: kwame, minutes: 60, dueAt: due });
  for (const r of rows) await db.insert(reminders).values(r).onConflictDoUpdate({ target: [reminders.appointmentId, reminders.userId, reminders.minutes], set: { dueAt: due, sentAt: null } });
}

/** Without a real database, the demo is made once in each server's memory, on first use. */
const store = globalThis as unknown as { __demo?: Promise<void> };
export function demoReady() {
  if (accountsOpen || !demoOn) return Promise.resolve();
  return (store.__demo ??= resetDemo().catch((e) => { store.__demo = undefined; throw e; }));
}
