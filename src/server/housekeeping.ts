import "server-only";
import { and, eq, gt, isNotNull, isNull, lt, lte, ne, or, sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { appointments, authTokens, callSignals, careAssignments, contactMessages, documents, followUps, notifications, rateLimits, sessions, users } from "@/db/schema";
import { audit } from "./audit";
import { notify } from "./notify";

/** Keeps only what is needed, for as long as it is needed. Runs every day, and the light part while the site is in use. */
export const CLOSE_DAYS = 30, KEEP = { notifications: 365, contact: 365 };
const DAY = 86_400_000, ago = (days: number) => new Date(Date.now() - days * DAY);

/** One reminder the day before a follow-up is due, or as soon as possible after that. No clinical details in it. */
export async function remindFollowUps() {
  const by = new Date(Date.now() + DAY).toISOString().slice(0, 10);
  const due = await db.update(followUps).set({ remindedOn: new Date().toISOString().slice(0, 10) }).where(and(isNull(followUps.doneAt), isNull(followUps.remindedOn), lte(followUps.dueOn, by))).returning({ patientId: followUps.patientId, dueOn: followUps.dueOn });
  for (const f of due) await notify(f.patientId, "A follow-up is due", `Something your care team asked for is due on ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(new Date(f.dueOn))}.`, "/account#follow-ups");
  return due.length;
}

/** Removes a patient and everything on their record for good. The security log keeps its own entries. */
export async function purge(userId: string) {
  const [u] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.role, "PATIENT")));
  if (!u) return false;
  const ahead = await db.select({ who: appointments.practitionerId }).from(appointments).where(and(eq(appointments.patientId, userId), eq(appointments.status, "CONFIRMED"), gt(appointments.startsAt, new Date())));
  await db.transaction(async (tx) => {
    await tx.delete(careAssignments).where(eq(careAssignments.patientId, userId));
    await tx.update(appointments).set({ cancelledBy: null }).where(eq(appointments.cancelledBy, userId));
    await tx.delete(users).where(eq(users.id, userId)); // records, files, messages and consents go with the account
  });
  for (const who of new Set(ahead.map((a) => a.who))) await notify(who, "An appointment was removed", "A patient closed their account, so their booking is gone. Please check your schedule.", "/clinic/schedule");
  await audit({ actor: null, action: "account.deleted", subject: ["user", userId] });
  return true;
}
export async function closeDue(now = new Date()) {
  const rows = await db.select({ id: users.id }).from(users).where(and(isNotNull(users.deleteAfter), lte(users.deleteAfter, now), eq(users.demo, false), eq(users.role, "PATIENT")));
  let n = 0; for (const r of rows) if (await purge(r.id)) n++;
  return n;
}
export async function housekeeping() {
  const followed = await remindFollowUps(), closed = await closeDue(), now = new Date();
  await Promise.all([
    db.delete(sessions).where(lt(sessions.expiresAt, now)),
    db.delete(authTokens).where(lt(authTokens.expiresAt, ago(1))),
    db.delete(rateLimits).where(lt(rateLimits.resetAt, ago(1))),
    db.delete(callSignals).where(lt(callSignals.createdAt, ago(1))),
    db.delete(documents).where(and(eq(documents.ready, false), lt(documents.createdAt, ago(1)))), // uploads that never finished
    db.delete(notifications).where(lt(notifications.createdAt, ago(KEEP.notifications))),
    db.delete(contactMessages).where(and(isNotNull(contactMessages.handledAt), lt(contactMessages.handledAt, ago(KEEP.contact)))),
  ]);
  return { followed, closed };
}
