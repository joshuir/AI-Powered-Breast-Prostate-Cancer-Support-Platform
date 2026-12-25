import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { appointments, assessments, careAssignments, clinicalNotes, documents, followUps, notifications, practitioners, profiles, specialties, users } from "@/db/schema";
import { open } from "./auth/crypto";
import { canOpenRecord } from "./records";
import type { Role } from "./permissions";
import { namesOf } from "./booking";

type Actor = { id: string; name: string; role: Role };
const safeOpen = (s: string) => { try { return open(s); } catch { return ""; } };

/** Everything on a patient's record. The caller must already have passed canOpenRecord (or be the patient). */
export async function record(patientId: string, opts: { forPatient: boolean }) {
  const [[patient], [profile], appts, assess, docs, notes, follow, care] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, patientId)),
    db.select().from(profiles).where(eq(profiles.userId, patientId)),
    db.select().from(appointments).where(eq(appointments.patientId, patientId)).orderBy(desc(appointments.startsAt)),
    db.select({ id: assessments.id, urgency: assessments.urgency, mode: assessments.mode, createdAt: assessments.createdAt, reviewedAt: assessments.reviewedAt, reviewedBy: assessments.reviewedBy }).from(assessments).where(eq(assessments.patientId, patientId)).orderBy(desc(assessments.createdAt)),
    db.select({ id: documents.id, kind: documents.kind, name: documents.name, mime: documents.mime, size: documents.size, note: documents.note, uploadedBy: documents.uploadedBy, createdAt: documents.createdAt }).from(documents).where(eq(documents.patientId, patientId)).orderBy(desc(documents.createdAt)),
    db.select().from(clinicalNotes).where(opts.forPatient ? and(eq(clinicalNotes.patientId, patientId), eq(clinicalNotes.shared, true)) : eq(clinicalNotes.patientId, patientId)).orderBy(desc(clinicalNotes.createdAt)),
    db.select().from(followUps).where(eq(followUps.patientId, patientId)).orderBy(asc(followUps.dueOn)),
    db.select({ id: careAssignments.id, practitionerId: careAssignments.practitionerId, startedAt: careAssignments.startedAt, specialty: specialties.name, profession: practitioners.profession }).from(careAssignments).innerJoin(specialties, eq(specialties.id, careAssignments.specialtyId)).leftJoin(practitioners, eq(practitioners.userId, careAssignments.practitionerId)).where(and(eq(careAssignments.patientId, patientId), isNull(careAssignments.endedAt))),
  ]);
  const names = await namesOf([...appts.map((a) => a.practitionerId), ...notes.map((n) => n.authorId), ...care.map((c) => c.practitionerId), ...docs.map((d) => d.uploadedBy), ...follow.map((f) => f.createdBy), ...assess.flatMap((a) => (a.reviewedBy ? [a.reviewedBy] : []))]);
  return {
    patient, profile: profile ?? null, names,
    appointments: appts.map((a) => ({ ...a, reason: a.reason ? safeOpen(a.reason) : "" })),
    assessments: assess, documents: docs,
    notes: notes.map((n) => ({ ...n, body: safeOpen(n.body) })),
    followUps: follow, care,
  };
}

/** One saved assessment, opened only for its patient or a clinician allowed to see the record. */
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
  return { reg: reg ?? null, verified, patients: mine, upcoming, toReview, due };
}

/** Appointments for whichever side is asking. */
export async function appointmentsFor(actor: Actor) {
  const rows = await db.select().from(appointments).where(or(eq(appointments.patientId, actor.id), eq(appointments.practitionerId, actor.id))).orderBy(desc(appointments.startsAt));
  const names = await namesOf(rows.flatMap((r) => [r.patientId, r.practitionerId]));
  return rows.map((r) => ({ ...r, reason: r.reason ? safeOpen(r.reason) : "", patient: names.get(r.patientId) ?? "", practitioner: names.get(r.practitionerId) ?? "" }));
}
