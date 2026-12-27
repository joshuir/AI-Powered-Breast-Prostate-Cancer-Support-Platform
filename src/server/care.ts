import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, notExists, or } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { isSeeded } from "./demo";
import { appointments, assessments, careAssignments, clinicalNotes, documents, documentReviews, followUps, notifications, practitioners, profiles, specialties, users } from "@/db/schema";
import { open } from "./auth/crypto";
import { audit } from "./audit";
import { notify } from "./notify";
import { canOpenRecord } from "./records";
import type { Role } from "./permissions";
import { namesOf } from "./booking";
import { groupScans } from "@/lib/scans";
import { HealthSchema, READING, type Contact, type Health } from "@/content/records";

type Actor = { id: string; name: string; role: Role };
const safeOpen = (s: string) => { try { return open(s); } catch { return ""; } };

/** Everything on a patient's record. The caller must already have passed canOpenRecord (or be the patient). */
export async function record(patientId: string, opts: { forPatient: boolean }) {
  const [[patient], [profile], appts, assess, docs, notes, follow, care] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, patientId)),
    db.select().from(profiles).where(eq(profiles.userId, patientId)),
    db.select().from(appointments).where(eq(appointments.patientId, patientId)).orderBy(desc(appointments.startsAt)),
    db.select({ id: assessments.id, urgency: assessments.urgency, mode: assessments.mode, createdAt: assessments.createdAt, reviewedAt: assessments.reviewedAt, reviewedBy: assessments.reviewedBy }).from(assessments).where(eq(assessments.patientId, patientId)).orderBy(desc(assessments.createdAt)),
    db.select({ id: documents.id, kind: documents.kind, name: documents.name, mime: documents.mime, size: documents.size, note: documents.note, uploadedBy: documents.uploadedBy, createdAt: documents.createdAt, studyDate: documents.studyDate, bodyPart: documents.bodyPart }).from(documents).where(and(eq(documents.patientId, patientId), eq(documents.ready, true))).orderBy(desc(documents.createdAt)),
    db.select().from(clinicalNotes).where(opts.forPatient ? and(eq(clinicalNotes.patientId, patientId), eq(clinicalNotes.shared, true)) : eq(clinicalNotes.patientId, patientId)).orderBy(desc(clinicalNotes.createdAt)),
    db.select().from(followUps).where(eq(followUps.patientId, patientId)).orderBy(asc(followUps.dueOn)),
    db.select({ id: careAssignments.id, practitionerId: careAssignments.practitionerId, startedAt: careAssignments.startedAt, specialty: specialties.name, area: specialties.slug, profession: practitioners.profession }).from(careAssignments).innerJoin(specialties, eq(specialties.id, careAssignments.specialtyId)).leftJoin(practitioners, eq(practitioners.userId, careAssignments.practitionerId)).where(and(eq(careAssignments.patientId, patientId), isNull(careAssignments.endedAt))),
  ]);
  const reviews = docs.length ? await db.select().from(documentReviews).where(inArray(documentReviews.documentId, docs.map((d) => d.id))).orderBy(asc(documentReviews.createdAt)) : [];
  const names = await namesOf([...reviews.map((r) => r.authorId), ...appts.map((a) => a.practitionerId), ...notes.map((n) => n.authorId), ...care.map((c) => c.practitionerId), ...docs.map((d) => d.uploadedBy), ...follow.map((f) => f.createdBy), ...assess.flatMap((a) => (a.reviewedBy ? [a.reviewedBy] : []))]);
  return {
    patient, profile: profile ?? null, names,
    appointments: appts.map((a) => ({ ...a, reason: a.reason ? safeOpen(a.reason) : "" })),
    health: profile?.health ? openHealth(profile.health) : null,
    assessments: assess,
    documents: docs.map((d) => ({ ...d, reviews: reviews.filter((r) => r.documentId === d.id).map((r) => ({ id: r.id, authorId: r.authorId, createdAt: r.createdAt, body: safeOpen(r.body), marks: r.marks ? (JSON.parse(safeOpen(r.marks) || "[]") as Mark[]) : [] })) })),
    notes: notes.map((n) => ({ ...n, body: safeOpen(n.body) })),
    followUps: follow, care,
    contact: (() => { try { return profile?.contact ? (JSON.parse(safeOpen(profile.contact)) as Contact) : null; } catch { return null; } })(),
  };
}

/** One saved assessment, opened only for its patient or a clinician allowed to see the record. */
export type Mark = { x: number; y: number; label: string; f?: number };
function openHealth(sealed: string): Health | null { try { return HealthSchema.partial().parse(JSON.parse(safeOpen(sealed) || "{}")) as Health; } catch { return null; } }

export async function readAssessment(id: string, actor: Actor) {
  const [row] = await db.select().from(assessments).where(eq(assessments.id, id));
  if (!row) return null;
  const allowed = actor.role === "PATIENT" ? row.patientId === actor.id : await canOpenRecord(actor, row.patientId);
  if (!allowed) return null;
  const data = JSON.parse(safeOpen(row.sealed) || "{}");
  const reviewer = row.reviewedBy ? (await namesOf([row.reviewedBy])).get(row.reviewedBy) : null;
  return { row, data, reviewNote: row.reviewNote ? safeOpen(row.reviewNote) : "", reviewer };
}

export async function unread(userId: string) {
  const [{ n }] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return n;
}
export const myNotifications = (userId: string) => db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(100);

/** The clinician's working view: their appointments, their patients and what is waiting for them. */
export async function clinic(actor: Actor) {
  const now = new Date(), soon = new Date(Date.now() + 14 * 86_400_000);
  const [[reg], mine, upcoming] = await Promise.all([
    db.select().from(practitioners).where(eq(practitioners.userId, actor.id)),
    db.select({ patientId: careAssignments.patientId, name: users.name, since: careAssignments.startedAt, specialty: specialties.name }).from(careAssignments).innerJoin(users, eq(users.id, careAssignments.patientId)).innerJoin(specialties, eq(specialties.id, careAssignments.specialtyId)).where(and(eq(careAssignments.practitionerId, actor.id), isNull(careAssignments.endedAt))).orderBy(asc(users.name)),
    db.select({ a: appointments, patient: users.name }).from(appointments).innerJoin(users, eq(users.id, appointments.patientId)).where(and(eq(appointments.practitionerId, actor.id), eq(appointments.status, "CONFIRMED"), gte(appointments.startsAt, new Date(now.getTime() - 3_600_000)), lt(appointments.startsAt, soon))).orderBy(asc(appointments.startsAt)),
  ]);
  const ids = mine.map((m) => m.patientId);
  const verified = Boolean(reg?.verifiedAt);
  const [toReview, due] = ids.length && verified ? await Promise.all([
    db.select({ id: assessments.id, patientId: assessments.patientId, urgency: assessments.urgency, createdAt: assessments.createdAt }).from(assessments).where(and(inArray(assessments.patientId, ids), isNull(assessments.reviewedAt))).orderBy(desc(assessments.createdAt)),
    db.select().from(followUps).where(and(inArray(followUps.patientId, ids), isNull(followUps.doneAt), lt(followUps.dueOn, new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)))).orderBy(asc(followUps.dueOn)),
  ]) : [[], []];
  // Scans and reports nobody has given feedback on yet: the reading list for radiologists.
  const scans = ids.length && verified ? await db.select({ id: documents.id, patientId: documents.patientId, kind: documents.kind, bodyPart: documents.bodyPart, createdAt: documents.createdAt, mime: documents.mime, name: documents.name, studyDate: documents.studyDate, uploadedBy: documents.uploadedBy, size: documents.size })
    .from(documents).where(and(inArray(documents.patientId, ids), eq(documents.ready, true), inArray(documents.kind, [...READING]), notExists(db.select({ id: documentReviews.id }).from(documentReviews).where(eq(documentReviews.documentId, documents.id))))).orderBy(asc(documents.createdAt)) : [];
  return { reg: reg ?? null, verified, patients: mine, upcoming, toReview, due, scans: groupScans(scans.map((s) => ({ ...s, reviews: [] as unknown[] }))) };
}

/** Appointments for whichever side is asking. */
export async function appointmentsFor(actor: Actor) {
  const rows = await db.select().from(appointments).where(or(eq(appointments.patientId, actor.id), eq(appointments.practitionerId, actor.id))).orderBy(desc(appointments.startsAt));
  const names = await namesOf(rows.flatMap((r) => [r.patientId, r.practitionerId]));
  return rows.map((r) => ({ ...r, reason: r.reason ? safeOpen(r.reason) : "", patient: names.get(r.patientId) ?? "", practitioner: names.get(r.practitionerId) ?? "" }));
}

/** One document's details and reviews (not the file), for its patient or an allowed clinician. */
export async function readDocument(id: string, actor: Actor) {
  const [d] = await db.select({ id: documents.id, patientId: documents.patientId, uploadedBy: documents.uploadedBy, kind: documents.kind, name: documents.name, mime: documents.mime, size: documents.size, note: documents.note, studyDate: documents.studyDate, bodyPart: documents.bodyPart, createdAt: documents.createdAt }).from(documents).where(and(eq(documents.id, id), eq(documents.ready, true)));
  if (!d) return null;
  const allowed = actor.role === "PATIENT" ? d.patientId === actor.id : await canOpenRecord(actor, d.patientId);
  if (!allowed) return null;
  const rows = await db.select().from(documentReviews).where(eq(documentReviews.documentId, id)).orderBy(desc(documentReviews.createdAt));
  // Without a database, a file added to the demo exists only in this server's memory, so it goes into the page itself.
  let inline: string | undefined;
  if (!accountsOpen && !isSeeded(id) && d.size <= 4 * 1024 * 1024) { const [f] = await db.select({ data: documents.data }).from(documents).where(eq(documents.id, id)); if (f.data) inline = `data:${d.mime};base64,${safeOpen(f.data)}`; }
  // the other slices of the same scan, so the viewer can move through all of them
  const series = d.mime === "application/dicom" ? (await db.select({ id: documents.id, name: documents.name }).from(documents).where(and(eq(documents.patientId, d.patientId), eq(documents.ready, true), eq(documents.mime, d.mime), eq(documents.kind, d.kind), eq(documents.bodyPart, d.bodyPart), d.studyDate ? eq(documents.studyDate, d.studyDate) : isNull(documents.studyDate))).limit(400)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })) : [];
  const names = await namesOf([d.uploadedBy, d.patientId, ...rows.map((r) => r.authorId)]);
  return { doc: d, names, inline, series, reviews: rows.map((r) => ({ id: r.id, authorId: r.authorId, createdAt: r.createdAt, body: safeOpen(r.body), marks: r.marks ? (JSON.parse(safeOpen(r.marks) || "[]") as Mark[]) : [] })) };
}

/** Tells the other side that a document arrived. */
export async function announceDocument(user: Actor, d: { id: string; patientId: string; kind: string; size: number }) {
  await audit({ actor: user, action: "document.uploaded", subject: ["document", d.id], detail: { patient: d.patientId, size: d.size } });
  if (d.patientId !== user.id) return notify(d.patientId, "A document was added to your record", "Your care team added a document to your record.", "/account/documents", { once: 30 });
  const team = await db.select({ id: careAssignments.practitionerId }).from(careAssignments).where(and(eq(careAssignments.patientId, d.patientId), isNull(careAssignments.endedAt)));
  for (const t of team) await notify(t.id, "A patient shared a document", `${user.name} added a ${d.kind.toLowerCase()} to their record.`, `/clinic/patients/${d.patientId}#documents`, { once: 30 });
}
