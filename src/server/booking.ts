import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, lt, sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { appointments, availability, practitioners, users } from "@/db/schema";

/**
 * Appointment slots. Accra is on GMT all year with no daylight saving, so minutes after midnight
 * in Accra are the same as in UTC. If clinicians in other time zones join, store a zone per clinician.
 */
export const DAY_MS = 86_400_000;
export const LEAD_MS = 2 * 3_600_000; // the earliest slot that can be booked is two hours away
export const HORIZON_DAYS = 28;

export type Slot = { start: string; end: string; modes: ("VIRTUAL" | "IN_PERSON")[] };

/** Published, verified specialists, for the public directory. */
export async function directory() {
  return db.select({ id: users.id, name: users.name, title: practitioners.title, profession: practitioners.profession, bio: practitioners.bio, cancers: practitioners.cancers, languages: practitioners.languages, location: practitioners.location, virtual: practitioners.offersVirtual, inPerson: practitioners.offersInPerson, qualifications: practitioners.qualifications, experienceYears: practitioners.experienceYears, affiliations: practitioners.affiliations, registrationBody: practitioners.registrationBody, registrationNumber: practitioners.registrationNumber, verifiedAt: practitioners.verifiedAt })
    .from(practitioners).innerJoin(users, eq(users.id, practitioners.userId))
    .where(and(eq(practitioners.published, true), isNotNull(practitioners.verifiedAt), eq(users.status, "ACTIVE"))).orderBy(asc(users.name));
}
/** The first open slot for each doctor, for the directory. */
export async function nextOpen(ids: string[]) {
  const out = new Map<string, Slot>();
  await Promise.all(ids.map(async (id) => { const [s] = await openSlots(id, 14); if (s) out.set(id, s); }));
  return out;
}
export async function specialist(id: string) {
  return (await directory()).find((d) => d.id === id) ?? null;
}

/** Open slots from now until `days` ahead, minus confirmed bookings. */
export async function openSlots(practitionerId: string, days = HORIZON_DAYS, now = Date.now()): Promise<Slot[]> {
  const [hours, taken, [p]] = await Promise.all([
    db.select().from(availability).where(eq(availability.practitionerId, practitionerId)),
    db.select({ at: appointments.startsAt }).from(appointments).where(and(eq(appointments.practitionerId, practitionerId), eq(appointments.status, "CONFIRMED"), gte(appointments.startsAt, new Date(now)), lt(appointments.startsAt, new Date(now + (days + 1) * DAY_MS)))),
    db.select({ v: practitioners.offersVirtual, i: practitioners.offersInPerson }).from(practitioners).where(eq(practitioners.userId, practitionerId)),
  ]);
  if (!p) return [];
  const busy = new Set(taken.map((t) => t.at.getTime()));
  const out: Slot[] = [];
  const day0 = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
  for (let d = 0; d <= days; d++) {
    const date = day0 + d * DAY_MS, weekday = new Date(date).getUTCDay();
    for (const h of hours.filter((x) => x.weekday === weekday)) {
      const modes = (h.mode === "VIRTUAL" ? ["VIRTUAL"] : h.mode === "IN_PERSON" ? ["IN_PERSON"] : ["VIRTUAL", "IN_PERSON"]).filter((m) => (m === "VIRTUAL" ? p.v : p.i)) as Slot["modes"];
      if (!modes.length) continue;
      for (let m = h.startMin; m + h.slotMin <= h.endMin; m += h.slotMin) {
        const start = date + m * 60_000;
        if (start < now + LEAD_MS || busy.has(start)) continue;
        out.push({ start: new Date(start).toISOString(), end: new Date(start + h.slotMin * 60_000).toISOString(), modes });
      }
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).filter((s, i, all) => i === 0 || s.start !== all[i - 1].start);
}

/** True when this exact slot is offered and free, for this mode. Checked again inside booking. */
export async function slotOpen(practitionerId: string, start: Date, mode: "VIRTUAL" | "IN_PERSON") {
  const slots = await openSlots(practitionerId);
  const s = slots.find((x) => x.start === start.toISOString());
  return s && s.modes.includes(mode) ? s : null;
}

export async function namesOf(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await db.select({ id: users.id, name: users.name, title: practitioners.title }).from(users).leftJoin(practitioners, eq(practitioners.userId, users.id)).where(inArray(users.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.title ? `${r.title} ${r.name}` : r.name]));
}

/** Appointments starting within the next day that have not had a reminder. */
export async function dueReminders(now = Date.now()) {
  return db.select().from(appointments).where(and(eq(appointments.status, "CONFIRMED"), raw`${appointments.reminderSentAt} is null`, gte(appointments.startsAt, new Date(now)), lt(appointments.startsAt, new Date(now + 36 * 3_600_000))));
}
