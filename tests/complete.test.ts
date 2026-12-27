import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "@/db";
import { appointments, auditLog, callSignals, careAssignments, contentRevisions, conversations, documentParts, documents, faqs, followUps, glossary, messages, notifications, practitioners, profiles, sessions, siteSettings, sources, specialties, topics, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { DEMO, resetDemo } from "@/server/demo";
import { answer } from "@/server/assistant";
import { getItem, history, restore, review, saveItem, saveSettings, setHidden, settings } from "@/server/cms";
import { checkSources, freshness } from "@/server/freshness";
import { closeDue, housekeeping, purge, remindFollowUps } from "@/server/housekeeping";
import { inbox, sendMessage, thread, unreadMessages } from "@/server/messages";
import { learnMeaning, near, forgetMeaning } from "@/server/meaning";
import { search } from "@/server/search";
import { papers } from "@/server/research";
import { exchange, visitFor } from "@/server/visits";
import { openBytes, readFile, sealBytes, typeOf } from "@/server/files";
import { clinic } from "@/server/care";
import { readSession, startSession } from "@/server/auth/service";
import { seal } from "@/server/auth/crypto";
import { readScan } from "@/lib/dicom";
import { practiceScan, SIZE, SLICES } from "@/content/demo/scan";
import type { Role } from "@/server/permissions";

type U = typeof users.$inferSelect;
const make = async (role: Role, name = `Test ${role}`): Promise<U> => (await db.insert(users).values({ email: `${role.toLowerCase()}-${Math.random().toString(36).slice(2, 9)}@example.test`, name, role, emailVerifiedAt: new Date() }).returning())[0];
const told = (id: string) => db.select().from(notifications).where(eq(notifications.userId, id));
let doctor: U, other: U, patient: U, editor: U, spec: string;
const care = async (p: U, d: U) => (await db.insert(careAssignments).values({ patientId: p.id, practitionerId: d.id, specialtyId: spec }).returning())[0];
const book = async (p: U, d: U, minutes: number, mode: "VIRTUAL" | "IN_PERSON" = "VIRTUAL") => { const s = new Date(Date.now() + minutes * 60_000); return (await db.insert(appointments).values({ patientId: p.id, practitionerId: d.id, startsAt: s, endsAt: new Date(+s + 1_800_000), mode, status: "CONFIRMED" }).returning())[0]; };

beforeAll(async () => {
  await sql`drop schema public cascade`; await sql`create schema public`; await sql`drop schema if exists drizzle cascade`;
  await migrate(db, { migrationsFolder: "drizzle" });
  await seed(); await learnMeaning(); await resetDemo();
  [doctor, other, patient, editor] = [await make("DOCTOR", "Abena Real"), await make("DOCTOR", "Kofi Real"), await make("PATIENT", "Mansa Real"), await make("CLINICAL_ADMIN", "Editor Real")];
  for (const d of [doctor, other]) await db.insert(practitioners).values({ userId: d.id, profession: "Oncologist", registrationBody: "MDC", registrationNumber: d.id.slice(0, 6), verifiedAt: new Date() });
  spec = (await db.select().from(specialties).where(eq(specialties.slug, "breast-cancer")))[0].id;
}, 60_000);
afterAll(() => sql.end());

describe("assistant", () => {
  const ask = (q: string, topic?: string) => answer(q, { questions: [], topic });
  it.each(["I can't breathe properly", "I am coughing up lots of blood", "my mum has collapsed", "I'm on chemo and have a fever", "I cannot pass urine", "my legs have gone numb and my back hurts"])("sends danger signs to 112: %s", async (q) => { const r = await ask(q); expect(r.kind).toBe("urgent"); expect(r.links[0].url).toBe("tel:112"); expect(r.ai).toBe(false); });
  it("answers a crisis with care and people, not cancer facts", async () => { const r = await ask("I don't want to live any more"); expect(r.kind).toBe("urgent"); expect(r.text).toMatch(/do not have to face it alone/); });
  it.each(["Do I have breast cancer?", "is this lump cancer", "how long do I have", "what are my chances"])("never gives a verdict: %s", async (q) => { const r = await ask(q); expect(r.kind).toBe("guide"); expect(`${r.text} ${r.points ?? ""}`).not.toMatch(/you (have|do not have|don't have) cancer|\d+ ?%/i); });
  it.each(["how much tamoxifen should I take", "should I stop my tablets"])("never advises on doses: %s", async (q) => expect((await ask(q)).text).toMatch(/cannot advise on medicines/));
  it("answers from the exact section, with sources", async () => { const r = await ask("What are the symptoms of liver cancer?"); expect(r.links[0].url).toBe("/knowledge/liver-cancer#symptoms"); expect(r.points!.join(" ")).toMatch(/jaundice/i); expect(r.sources.length).toBeGreaterThan(0); });
  it("follows the conversation, and lets go when the subject changes", async () => {
    expect((await ask("how is it treated?", "liver-cancer")).links[0].url).toBe("/knowledge/liver-cancer#treatment");
    expect((await ask("What is a PSA test?", "breast-cancer")).text).toMatch(/PSA/);
  });
  it("does not guess about a symptom", async () => { const r = await ask("my eyes have turned yellow"); expect(r.links[0].url).toBe("/assessment"); expect(r.text).toMatch(/cannot say what it is/); });
  it("says when it does not know", async () => expect((await ask("what is the capital of France")).text).toMatch(/could not find/));
});

describe("assistant with an AI service", () => {
  let server: Server, said = "", reply = "";
  beforeAll(async () => { server = createServer((q, s) => { let b = ""; q.on("data", (c) => (b += c)).on("end", () => { said = b; s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ model: "stand-in", choices: [{ message: { content: reply } }] })); }); }); await new Promise<void>((r) => server.listen(0, r)); process.env.OPENAI_API_KEY = "test-key-not-real"; process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`; });
  afterAll(() => { delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_BASE_URL; server.close(); });
  const out = (answer: string, cite: string[] = []) => (reply = JSON.stringify({ found: true, answer, points: [], cite }));
  it("uses a safe answer and shows only sources it was given", async () => { out("Warning signs include yellow skin or eyes.", ["made-up-source"]); const r = await answer("What are the symptoms of liver cancer?", { questions: [] }); expect(r.ai).toBe(true); expect(r.sources).toHaveLength(0); });
  it("throws away an answer that diagnoses, and shows the page instead", async () => { out("You have cancer. You have an 80% chance."); const r = await answer("What are the symptoms of liver cancer?", { questions: [] }); expect(r.ai).toBe(false); expect(r.points!.length).toBeGreaterThan(2); });
  it("removes contact details, and never sends danger signs", async () => { out("Fine."); await answer("What are the symptoms of liver cancer? email me at ama@example.com or 0244123456", { questions: [] }); expect(said).toContain("liver cancer"); expect(said).not.toMatch(/ama@example|0244123456/); said = ""; await answer("I can't breathe", { questions: [] }); expect(said).toBe(""); });
});

describe("content management", () => {
  const block = { h: "What it is", p: "Plain words.", cite: ["who-breast"] };
  it("creates a page that is searchable at once and waits for review", async () => {
    const r = await saveItem(editor, "article", null, { title: "Zebra gland tumour", kind: "cancer", system: "Other", aliases: ["zebroma"], summary: "A made-up page for a test.", facts: [["Fact", "One"]], related: [], body: [block] });
    expect(r).toEqual({ ok: true, ref: "zebra-gland-tumour" });
    expect((await search("zebroma", null))[0].url).toBe("/knowledge/zebra-gland-tumour");
    expect((await getItem("article", "zebra-gland-tumour"))!.review).toBe("AWAITING_REVIEW");
  });
  it("refuses a page without sources, an unknown source and a second page with the same name", async () => {
    const base = { title: "Zebra gland tumour", kind: "cancer", system: "Other", aliases: [], summary: "x", facts: [], related: [] };
    expect((await saveItem(editor, "article", null, { ...base, body: [{ p: "No source" }] })).ok).toBe(false);
    expect((await saveItem(editor, "article", null, { ...base, body: [{ p: "x", cite: ["nope"] }] })).ok).toBe(false);
    expect((await saveItem(editor, "article", null, { ...base, body: [block] })).ok).toBe(false);
  });
  it("keeps staff edits when the site is built again, asks for a new review, and can go back", async () => {
    const [t] = await db.select().from(topics).where(eq(topics.slug, "symptoms")).limit(1), before = t.summary;
    await review(editor, "topic", t.id, true);
    expect((await saveItem(editor, "topic", t.id, { specialtyId: t.specialtyId, title: t.title, group: t.group, summary: "Edited by staff.", body: t.body }, "Shorter")).ok).toBe(true);
    const now = await getItem("topic", t.id); expect(now!.review).toBe("AWAITING_REVIEW"); expect(now!.version).toBe(t.version + 1);
    await seed(); expect((await getItem("topic", t.id))!.summary).toBe("Edited by staff.");
    const [old] = await history("topic", t.id); expect(old.note).toBe("Shorter");
    expect((await restore(editor, old.id)).ok).toBe(true); expect((await getItem("topic", t.id))!.summary).toBe(before);
  });
  it("keeps edited words and questions through a new build, without doubles", async () => {
    const [q] = await db.select().from(faqs).limit(1), n = await db.$count(faqs), w = await db.$count(glossary);
    await saveItem(editor, "faq", q.id, { question: "A new wording?", answer: "Yes." });
    const g = (await getItem("term", "biopsy")) ?? (await getItem("term", "core-biopsy")); const ref = String(g!.slug);
    await saveItem(editor, "term", ref, { term: g!.term, meaning: "Staff meaning.", category: g!.category, aliases: g!.aliases, article: g!.article, sourceId: g!.sourceId ?? (await db.select().from(sources).limit(1))[0].id });
    await seed(); expect(await db.$count(faqs)).toBe(n); expect(await db.$count(glossary)).toBe(w); expect((await getItem("term", ref))!.meaning).toBe("Staff meaning.");
  });
  it("hides a page everywhere", async () => { await setHidden(editor, "article", "zebra-gland-tumour", true); expect((await search("zebroma", null)).some((h) => h.url.includes("zebra"))).toBe(false); await seed(); expect((await getItem("article", "zebra-gland-tumour"))!.hidden).toBe(true); });
  it("records the author of a review and each change", async () => { await review(editor, "article", "liver-cancer", true); expect((await getItem("article", "liver-cancer"))!.reviewedBy).toBe(editor.id); expect((await db.select().from(auditLog).where(eq(auditLog.action, "content.edited"))).length).toBeGreaterThan(1); });
  it("checks website words and falls back to the standard ones", async () => {
    expect(await saveSettings(editor, { "contact.email": "not an email" })).toHaveProperty("contact.email");
    expect(await saveSettings(editor, { announcement: "Clinic closed Friday", "hero.title": "" })).toEqual({});
    expect((await db.select().from(siteSettings).where(eq(siteSettings.key, "announcement")))[0].value).toBe("Clinic closed Friday");
    expect((await settings())["hero.title"]).toBe("Understand cancer.");
    expect(await db.$count(contentRevisions, eq(contentRevisions.kind, "setting"))).toBe(1);
  });
});

describe("up to date", () => {
  it("notices a missing page and a publisher's change, and tells reviewers", async () => {
    let date = "2026-01-02"; const server = createServer((q, s) => { if (q.url === "/gone") { s.statusCode = 404; return s.end(); } if (q.url === "/busy") { s.statusCode = 403; return s.end(); } s.setHeader("content-type", "text/html"); s.end(`<script>{"dateModified":"${date}"}</script>${Math.random()}`); });
    await new Promise<void>((r) => server.listen(0, r)); const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    await db.update(sources).set({ linkCheckedAt: new Date() });
    const [a, b, c] = await db.select().from(sources).limit(3);
    const point = async () => { for (const [s, u] of [[a, "/page"], [b, "/gone"], [c, "/busy"]] as const) await db.update(sources).set({ url: at + u, linkCheckedAt: null }).where(eq(sources.id, s.id)); };
    await point(); expect(await checkSources(3)).toMatchObject({ checked: 3, changed: 0, broken: 1 });
    await point(); expect((await checkSources(3)).changed).toBe(0); // the same date again is not a change, although the page code differs
    date = "2026-05-06"; await point(); expect((await checkSources(3)).changed).toBe(1);
    const f = await freshness(), ids = f.attention.map((s) => s.id); expect(ids).toEqual(expect.arrayContaining([a.id, b.id])); expect(ids).not.toContain(c.id);
    expect((await told(editor.id)).some((n) => n.title.includes("sources"))).toBe(true);
    server.close();
  });
});

describe("messages", () => {
  it("open with care or a booking, stay sealed, and count unread", async () => {
    expect(await sendMessage(patient, doctor.id, "Hello")).toMatch(/while they look after you/);
    await care(patient, doctor); expect(await sendMessage(patient, doctor.id, "My private question")).toBeNull();
    expect((await db.select().from(messages).innerJoin(conversations, eq(conversations.id, messages.conversationId)).where(eq(conversations.patientId, patient.id)))[0].messages.body).not.toContain("private");
    expect(await unreadMessages(doctor)).toBe(1); expect((await thread(doctor, patient.id))!.lines[0].body).toBe("My private question"); expect(await unreadMessages(doctor)).toBe(0);
    expect((await told(doctor.id)).map((n) => `${n.title} ${n.body}`).join()).not.toContain("private question");
    expect(await thread(other, patient.id)).toBeNull(); expect(await sendMessage(other, patient.id, "Hi")).not.toBeNull();
  });
  it("closes for a clinician when care ends, while the patient can still read", async () => {
    await db.update(careAssignments).set({ endedAt: new Date() }).where(and(eq(careAssignments.patientId, patient.id), eq(careAssignments.practitionerId, doctor.id)));
    expect(await thread(doctor, patient.id)).toBeNull(); const t = await thread(patient, doctor.id); expect(t!.canWrite).toBe(false); expect(t!.lines).toHaveLength(1); expect((await inbox(doctor)).length).toBe(0);
  });
  it("never links real and demo people", async () => { await db.insert(careAssignments).values({ patientId: DEMO.patient, practitionerId: doctor.id, specialtyId: spec }); expect(await sendMessage(doctor, DEMO.patient, "Hi")).not.toBeNull(); await db.delete(careAssignments).where(eq(careAssignments.practitionerId, doctor.id)); });
  it("refuses another patient's document", async () => { const p2 = await make("PATIENT"); await care(patient, doctor); const [d] = await db.insert(documents).values({ patientId: p2.id, uploadedBy: p2.id, kind: "Other", name: "x", mime: "application/pdf", size: 1, data: seal("eA==") }).returning(); expect(await sendMessage(patient, doctor.id, "see this", d.id)).toMatch(/could not be attached/); });
});

describe("video visits", () => {
  it("let in only the two people, only near the time", async () => {
    const now = await book(patient, doctor, 5), later = await book(patient, doctor, 600), face = await book(patient, doctor, 100, "IN_PERSON");
    expect(await visitFor(patient, now.id)).toBeTruthy(); expect(await visitFor(other, now.id)).toBeNull(); expect(await visitFor(patient, face.id)).toBeNull();
    const sent = await exchange(patient, now.id, 0, [{ hello: 1 }]); expect(sent).toBeTruthy();
    const got = await exchange(doctor, now.id, 0, []); expect(JSON.stringify(got)).toContain("hello");
    expect(await exchange(patient, later.id, 0, [{ x: 1 }])).toBeNull(); expect(await exchange(other, now.id, 0, [])).toBeNull();
  });
});

describe("scans and large files", () => {
  const ref = JSON.parse(readFileSync("tests/fixtures/scans.json", "utf8")) as Record<string, { pts: [number, number, number[]][]; frame: number; slope: number; int: number; pi: string }>;
  it.each(Object.keys(ref))("reads %s as the reference reader does", async (name) => {
    const scan = readScan(new Uint8Array(readFileSync(`tests/fixtures/${name}.dcm`))), f = await scan.frame(ref[name].frame), r = ref[name];
    if (!("grey" in f)) { for (const [y, x, v] of r.pts) for (const k of [0, 1, 2]) expect(Math.abs(f.rgba[(y * scan.cols + x) * 4 + k] - v[k])).toBeLessThan(6); return; }
    for (const [y, x, [v]] of r.pts) expect(Math.abs(f.grey[y * scan.cols + x] - (v * r.slope + r.int))).toBeLessThan(1);
  });
  it("reads the practice scan, and says what is wrong with a file that is not a scan", async () => { const s = readScan(new Uint8Array(practiceScan())); expect([s.frames, s.rows, s.cols]).toEqual([SLICES, SIZE, SIZE]); expect(() => readScan(new Uint8Array(400))).toThrow(); });
  it("knows files by their first bytes, not their name", () => { expect(typeOf(practiceScan())).toBe("application/dicom"); expect(typeOf(Buffer.from("MZ this is a program"))).toBeNull(); });
  it("accepts a scan of 60 MB and nothing larger", async () => { const row = (size: number) => db.insert(documents).values({ patientId: patient.id, uploadedBy: patient.id, kind: "Other", name: "x", mime: "", size, data: "", ready: false }); await row(60 * 1024 * 1024); await expect(row(60 * 1024 * 1024 + 1)).rejects.toThrow(); });
  it("seals each piece and gives the file back whole", async () => {
    const a = Buffer.alloc(200_000, 7), b = Buffer.from("the end"); expect(openBytes(sealBytes(b)).equals(b)).toBe(true); const bad = sealBytes(b); bad[30] ^= 1; expect(() => openBytes(bad)).toThrow();
    const [d] = await db.insert(documents).values({ patientId: patient.id, uploadedBy: patient.id, kind: "MRI scan", name: "big", mime: "application/dicom", size: a.length + b.length, data: "" }).returning();
    await db.insert(documentParts).values([a, b].map((x, n) => ({ documentId: d.id, n, size: x.length, data: sealBytes(x) })));
    expect(Buffer.from(await new Response(readFile({ id: d.id, data: "" })).arrayBuffer()).equals(Buffer.concat([a, b]))).toBe(true);
    expect((await clinic(doctor)).scans.map((s) => s.id)).toContain(d.id); // it is on the reading list until someone gives feedback
  });
});

describe("search", () => {
  it.each([["my eyes and skin have turned yellow", /pancreatic|liver/], ["food gets stuck when I swallow", /oesophageal/], ["injection that stops cervical cancer", /hpv|cervical/]])("understands %s", async (q, want) => { forgetMeaning(); expect((await search(q, null)).slice(0, 4).map((h) => h.url).join(" ")).toMatch(want); expect((await near(q))[0].s).toBeGreaterThan(0.5); });
  it("finds a person's own things and nobody else's", async () => {
    const p = await make("PATIENT", "Searchable Person"); await care(p, other); await book(p, other, 5000);
    expect((await search("Searchable", other)).map((h) => h.url)).toContain(`/clinic/patients/${p.id}`);
    expect((await search("Searchable", doctor)).some((h) => h.kind === "record" || h.kind === "appointment")).toBe(false);
    expect((await search("appointment Kofi", p))[0]).toMatchObject({ kind: "appointment", url: "/account/appointments" });
    expect((await search("Searchable", null)).some((h) => ["record", "appointment", "person"].includes(h.kind))).toBe(false);
  });
  it("lists published papers, and copes when the database is down", async () => {
    const server = createServer((q, s) => { if (q.url!.includes("down")) { s.statusCode = 500; return s.end(); } s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ resultList: { result: [{ id: "123", source: "MED", title: "A <i>trial</i> of tests.", authorString: "A A, B B, C C, D D", journalTitle: "J", pubYear: "2026", isOpenAccess: "Y", pubType: "review", citedByCount: 4 }, { id: "javascript:1", source: "MED", title: "bad" }] } })); });
    await new Promise<void>((r) => server.listen(0, r)); process.env.EUROPEPMC_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
    const [p, ...rest] = await papers("liver cancer", "best"); expect(p).toMatchObject({ title: "A trial of tests", authors: "A A, B B, C C and others", open: true, review: true, url: "https://europepmc.org/article/MED/123" }); expect(rest).toHaveLength(0);
    await expect(papers("down", "new")).rejects.toThrow(); server.close(); delete process.env.EUROPEPMC_URL;
  });
});

describe("housekeeping", () => {
  it("reminds about a follow-up once, without saying what it is", async () => {
    const p = await make("PATIENT"), tomorrow = new Date(Date.now() + 80_000_000).toISOString().slice(0, 10);
    await db.insert(followUps).values([{ patientId: p.id, createdBy: doctor.id, title: "Secret scan", dueOn: tomorrow }, { patientId: p.id, createdBy: doctor.id, title: "Later", dueOn: "2099-01-01" }]);
    await remindFollowUps(); await remindFollowUps(); const n = await told(p.id); expect(n).toHaveLength(1); expect(n[0].body).not.toContain("Secret");
  });
  it("deletes a closed account and everything on it, but only after the wait", async () => {
    const p = await make("PATIENT"); await care(p, doctor); await book(p, doctor, 9000); await db.insert(profiles).values({ userId: p.id, health: seal("{}") }); await sendMessage(p, doctor.id, "Goodbye");
    await db.update(users).set({ deleteAfter: new Date(Date.now() + 1e6) }).where(eq(users.id, p.id)); expect(await closeDue()).toBe(0);
    await db.update(users).set({ deleteAfter: new Date(Date.now() - 1) }).where(eq(users.id, p.id)); expect(await closeDue()).toBe(1);
    for (const n of [db.$count(users, eq(users.id, p.id)), db.$count(profiles, eq(profiles.userId, p.id)), db.$count(appointments, eq(appointments.patientId, p.id)), db.$count(conversations, eq(conversations.patientId, p.id)), db.$count(careAssignments, eq(careAssignments.patientId, p.id))]) expect(await n).toBe(0);
    expect((await told(doctor.id)).some((n) => n.title === "An appointment was removed")).toBe(true); expect(await purge(doctor.id)).toBe(false);
  });
  it("clears what is no longer needed and keeps the rest", async () => {
    const old = new Date(Date.now() - 3 * 86_400_000), [d] = await db.insert(documents).values({ patientId: patient.id, uploadedBy: patient.id, kind: "Other", name: "half", mime: "application/pdf", size: 9, data: "", ready: false, createdAt: old }).returning(), a = await book(patient, doctor, 30);
    await db.insert(callSignals).values({ appointmentId: a.id, fromId: patient.id, data: {}, createdAt: old }); await db.insert(sessions).values({ tokenHash: "old", userId: patient.id, expiresAt: old, lastSeenAt: old });
    const kept = await db.$count(documents, eq(documents.ready, true)); await housekeeping();
    expect(await db.$count(documents, eq(documents.id, d.id))).toBe(0); expect(await db.$count(documents, eq(documents.ready, true))).toBe(kept); expect(await db.$count(sessions, eq(sessions.tokenHash, "old"))).toBe(0); expect(await db.$count(callSignals, eq(callSignals.appointmentId, a.id))).toBe(0);
  });
});

describe("demo content manager", () => {
  it("never exists beside a real database, and could not sign in if it did", async () => {
    expect(await db.$count(users, eq(users.id, DEMO.manager))).toBe(0);
    const [m] = await db.insert(users).values({ email: "x-manager@example.test", name: "X", role: "CLINICAL_ADMIN", demo: true, emailVerifiedAt: new Date() }).returning(), s = await startSession(m, false, null);
    expect(await readSession(s.token)).toBeNull();
  });
});
