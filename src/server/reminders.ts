import "server-only";
import { and, eq, gt, inArray, isNull, lte, notExists, or } from "drizzle-orm";
import { db } from "@/db";
import { appointments, reminderPrefs, reminders, users } from "@/db/schema";
import { leadLabel, REMINDER_DEFAULT, REMINDER_TIMES, type ReminderPrefs } from "@/content/reminders";
import { namesOf } from "./booking";
import { remindFollowUps } from "./housekeeping";
import { cancelMail, scheduleMail } from "./mail";
import { notify, notifyMail } from "./notify";

/**
 * Appointment reminders.
 *  - planReminders writes one row per person and lead time. It runs whenever an appointment or a preference changes.
 *  - Emails are handed to the provider at that moment with the exact time to send them, so they arrive on time
 *    even though the free hosting plan only runs its own timer once a day.
 *  - In-app reminders are delivered by runDue: when either person has the site open (checked every minute),
 *    and from /api/cron/reminders. runDue also sends any email the provider did not accept earlier.
 * Never put clinical details in a reminder.
 */
type Appt = typeof appointments.$inferSelect;
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(d);

export async function prefsOf(userId: string): Promise<ReminderPrefs> {
  const [p] = await db.select().from(reminderPrefs).where(eq(reminderPrefs.userId, userId));
  return p ? { minutes: p.minutes, inApp: p.inApp, email: p.email } : REMINDER_DEFAULT;
}

async function words(a: Appt, userId: string, lead: string) {
  const patient = userId === a.patientId, names = await namesOf([a.practitionerId]);
  return patient
    ? { title: `Your appointment is in ${lead}`, body: `Your ${a.mode === "VIRTUAL" ? "online" : "in-person"} appointment with ${names.get(a.practitionerId)} is on ${when(a.startsAt)} (Accra time)${a.mode === "IN_PERSON" && a.location ? `, at ${a.location}` : ""}.`, url: "/account/appointments" }
    : { title: `You have an appointment in ${lead}`, body: `You have an ${a.mode === "VIRTUAL" ? "online" : "in-person"} appointment on ${when(a.startsAt)} (Accra time).`, url: `/clinic/appointments#a-${a.id}` };
}

/** Rebuilds the reminders for one appointment, for both people or only one of them. Safe to run at any time. */
export async function planReminders(appointmentId: string, only?: string) {
  const [a] = await db.select().from(appointments).where(eq(appointments.id, appointmentId));
  if (!a) return;
  const old = await db.delete(reminders).where(and(eq(reminders.appointmentId, a.id), only ? eq(reminders.userId, only) : undefined)).returning();
  for (const r of old) if (r.emailId && !r.sentAt) await cancelMail(r.emailId);
  if (a.status !== "CONFIRMED") return;
  const people = await db.select({ id: users.id, email: users.email, name: users.name, demo: users.demo }).from(users).where(inArray(users.id, only ? [only] : [a.patientId, a.practitionerId]));
  for (const u of people) {
    const p = await prefsOf(u.id);
    if (!p.inApp && !p.email) continue;
    for (const minutes of p.minutes) {
      const dueAt = new Date(a.startsAt.getTime() - minutes * 60_000);
      if (dueAt.getTime() <= Date.now()) continue; // too late for this one
      const [row] = await db.insert(reminders).values({ appointmentId: a.id, userId: u.id, minutes, dueAt }).onConflictDoNothing().returning({ id: reminders.id });
      if (!row || !p.email || u.demo) continue;
      const w = await words(a, u.id, leadLabel(minutes));
      const emailId = await scheduleMail(notifyMail(u, w.title, w.body, w.url), dueAt, row.id);
      if (emailId) await db.update(reminders).set({ emailId }).where(eq(reminders.id, row.id));
    }
  }
}

export async function savePrefs(userId: string, p: ReminderPrefs) {
  const known = new Set<number>(REMINDER_TIMES.map(([m]) => m)), row = { ...p, minutes: p.minutes.filter((m) => known.has(m)).sort((a, b) => b - a) };
  await db.insert(reminderPrefs).values({ userId, ...row }).onConflictDoUpdate({ target: reminderPrefs.userId, set: row });
  const next = await db.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.status, "CONFIRMED"), gt(appointments.startsAt, new Date()), or(eq(appointments.patientId, userId), eq(appointments.practitionerId, userId))));
  for (const a of next) await planReminders(a.id, userId);
}

/** Delivers every reminder that is due, for one person or for everyone. Each row is claimed first, so it is sent once. */
export async function runDue(userId?: string, now = new Date()) {
  const due = await db.update(reminders).set({ sentAt: now }).where(and(isNull(reminders.sentAt), lte(reminders.dueAt, now), userId ? eq(reminders.userId, userId) : undefined)).returning();
  // If several are due for the same visit (nobody looked for a day), only the closest one is useful.
  const latest = new Map<string, (typeof due)[number]>();
  for (const r of due) { const k = `${r.appointmentId}:${r.userId}`, o = latest.get(k); if (!o || r.minutes < o.minutes) latest.set(k, r); }
  let sent = 0;
  for (const r of latest.values()) {
    const [a] = await db.select().from(appointments).where(eq(appointments.id, r.appointmentId));
    if (!a || a.status !== "CONFIRMED" || a.startsAt <= now) continue;
    const p = await prefsOf(r.userId), left = a.startsAt.getTime() - now.getTime();
    // Late by more than a few minutes? Say how long is really left.
    const late = r.minutes * 60_000 - left > 10 * 60_000, h = Math.round(left / 3_600_000), m = Math.max(1, Math.round(left / 60_000));
    const w = await words(a, r.userId, late ? (h >= 2 ? `about ${h} hours` : `${m} minute${m === 1 ? "" : "s"}`) : leadLabel(r.minutes));
    await notify(r.userId, w.title, w.body, w.url, { email: p.email && !r.emailId, inApp: p.inApp });
    sent++;
  }
  return sent;
}

/** Plans reminders for upcoming appointments that have none, for example after an interrupted booking. */
export async function planMissing() {
  const rows = await db.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.status, "CONFIRMED"), gt(appointments.startsAt, new Date()), notExists(db.select({ id: reminders.id }).from(reminders).where(eq(reminders.appointmentId, appointments.id)))));
  for (const r of rows) await planReminders(r.id);
}

/** Everyone's due reminders, at most once a minute per server. Called quietly while the site is in use. */
let last = 0, hourly = 0;
export async function sweep() {
  if (Date.now() - last < 60_000) return;
  last = Date.now();
  try { await runDue(); if (Date.now() - hourly > 3_600_000) { hourly = Date.now(); await remindFollowUps(); } } catch (e) { console.error("Reminder sweep failed:", (e as Error).message); }
}
