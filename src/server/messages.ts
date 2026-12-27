import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { appointments, careAssignments, conversations, documents, messages, practitioners, users } from "@/db/schema";
import { audit } from "./audit";
import { open, seal } from "./auth/crypto";
import { namesOf } from "./booking";
import { notify } from "./notify";
import { canOpenRecord } from "./records";
import type { Role } from "./permissions";
import { sameWorld } from "./worlds";

type Actor = { id: string; name: string; role: Role };
const safeOpen = (s: string) => { try { return open(s); } catch { return ""; } };
const pair = (actor: Actor, other: string) => (actor.role === "PATIENT" ? { patientId: actor.id, practitionerId: other } : { patientId: other, practitionerId: actor.id });

/** Two people may write to each other while the clinician looks after the patient, or has a visit booked with them. */
export async function mayWrite(actor: Actor, other: string) {
  const { patientId, practitionerId } = pair(actor, other);
  if (!(await sameWorld(patientId, practitionerId))) return false;
  const [doc] = await db.select({ v: practitioners.verifiedAt }).from(practitioners).where(eq(practitioners.userId, practitionerId));
  if (!doc?.v) return false;
  const [[care], [visit]] = await Promise.all([
    db.select({ id: careAssignments.id }).from(careAssignments).where(and(eq(careAssignments.patientId, patientId), eq(careAssignments.practitionerId, practitionerId), isNull(careAssignments.endedAt))).limit(1),
    db.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.patientId, patientId), eq(appointments.practitionerId, practitionerId), eq(appointments.status, "CONFIRMED"), gt(appointments.endsAt, new Date()))).limit(1),
  ]);
  return Boolean(care || visit);
}
/** Everyone this person can write to now, and earlier conversations a patient can still read. */
export async function inbox(actor: Actor) {
  const me = actor.role === "PATIENT", mine = me ? careAssignments.patientId : careAssignments.practitionerId, theirs = me ? careAssignments.practitionerId : careAssignments.patientId;
  const [care, visits, talks] = await Promise.all([
    db.select({ id: theirs }).from(careAssignments).where(and(eq(mine, actor.id), isNull(careAssignments.endedAt))),
    db.select({ id: me ? appointments.practitionerId : appointments.patientId }).from(appointments).where(and(eq(me ? appointments.patientId : appointments.practitionerId, actor.id), eq(appointments.status, "CONFIRMED"), gt(appointments.endsAt, new Date()))),
    db.select().from(conversations).where(eq(me ? conversations.patientId : conversations.practitionerId, actor.id)).orderBy(desc(conversations.lastAt)),
  ]);
  const open = new Set([...care, ...visits].map((x) => x.id)), ids = [...new Set([...talks.map((t) => (me ? t.practitionerId : t.patientId)).filter((id) => me || open.has(id)), ...open])];
  if (!ids.length) return [];
  const [names, jobs, waiting] = await Promise.all([
    namesOf(ids), db.select({ id: practitioners.userId, p: practitioners.profession }).from(practitioners).where(inArray(practitioners.userId, ids)),
    talks.length ? db.select({ id: messages.conversationId, n: count() }).from(messages).where(and(inArray(messages.conversationId, talks.map((t) => t.id)), ne(messages.authorId, actor.id), isNull(messages.readAt))).groupBy(messages.conversationId) : [],
  ]);
  return ids.map((id) => { const t = talks.find((x) => (me ? x.practitionerId : x.patientId) === id); return { id, name: names.get(id) ?? "", role: me ? jobs.find((j) => j.id === id)?.p ?? "Clinician" : "Patient", lastAt: t?.lastAt ?? null, unread: waiting.find((w) => w.id === t?.id)?.n ?? 0 }; });
}
export async function unreadMessages(actor: Actor) {
  const [r] = await db.select({ n: count() }).from(messages).innerJoin(conversations, eq(conversations.id, messages.conversationId)).where(and(or(eq(conversations.patientId, actor.id), eq(conversations.practitionerId, actor.id)), ne(messages.authorId, actor.id), isNull(messages.readAt)));
  return r.n;
}
export type Line = { id: string; mine: boolean; body: string; at: string; read: boolean; document: { id: string; kind: string } | null };
/** One conversation, oldest first. Opening it marks the other person's messages as read. */
export async function thread(actor: Actor, other: string): Promise<{ lines: Line[]; canWrite: boolean } | null> {
  const p = pair(actor, other), canWrite = await mayWrite(actor, other);
  if (actor.role !== "PATIENT" && !canWrite) return null; // a clinician's access ends with the care
  const [c] = await db.select().from(conversations).where(and(eq(conversations.patientId, p.patientId), eq(conversations.practitionerId, p.practitionerId)));
  if (!c) return canWrite ? { lines: [], canWrite } : null;
  const rows = (await db.select({ m: messages, kind: documents.kind }).from(messages).leftJoin(documents, eq(documents.id, messages.documentId)).where(eq(messages.conversationId, c.id)).orderBy(desc(messages.createdAt)).limit(200)).reverse();
  await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.conversationId, c.id), ne(messages.authorId, actor.id), isNull(messages.readAt)));
  return { canWrite, lines: rows.map(({ m, kind }) => ({ id: m.id, mine: m.authorId === actor.id, body: safeOpen(m.body), at: m.createdAt.toISOString(), read: Boolean(m.readAt), document: m.documentId && kind ? { id: m.documentId, kind } : null })) };
}
/** A whole conversation without marking it read, for a person's own download. */
export async function allLines(actor: Actor, other: string) {
  const [t] = await db.select().from(conversations).where(actor.role === "PATIENT" ? and(eq(conversations.patientId, actor.id), eq(conversations.practitionerId, other)) : and(eq(conversations.practitionerId, actor.id), eq(conversations.patientId, other)));
  return t ? (await db.select().from(messages).where(eq(messages.conversationId, t.id)).orderBy(asc(messages.createdAt))).map((m) => ({ mine: m.authorId === actor.id, at: m.createdAt, body: open(m.body) })) : [];
}
export async function sendMessage(actor: Actor, other: string, body: string, documentId?: string): Promise<string | null> {
  if (!(await mayWrite(actor, other))) return "You can write to a clinician while they look after you or have a visit booked with you.";
  const p = pair(actor, other);
  if (documentId) {
    const [d] = await db.select({ patientId: documents.patientId }).from(documents).where(and(eq(documents.id, documentId), eq(documents.ready, true)));
    if (!d || d.patientId !== p.patientId || (actor.role !== "PATIENT" && !(await canOpenRecord(actor, p.patientId)))) return "That document could not be attached.";
  }
  const [c] = await db.insert(conversations).values(p).onConflictDoUpdate({ target: [conversations.patientId, conversations.practitionerId], set: { lastAt: new Date() } }).returning({ id: conversations.id });
  await db.insert(messages).values({ conversationId: c.id, authorId: actor.id, body: seal(body), documentId: documentId || null });
  await audit({ actor, action: "message.sent", subject: ["conversation", c.id], detail: { patient: p.patientId } });
  await notify(other, "New message", `${actor.name} sent you a message.`, actor.role === "PATIENT" ? `/clinic/messages?with=${actor.id}` : `/account/messages?with=${actor.id}`, { once: 15 });
  return null;
}
/** A patient's documents that can be attached. */
export const attachable = (patientId: string) => db.select({ id: documents.id, kind: documents.kind, bodyPart: documents.bodyPart, createdAt: documents.createdAt }).from(documents).where(and(eq(documents.patientId, patientId), eq(documents.ready, true))).orderBy(desc(documents.createdAt)).limit(40);
