import "server-only";
import { and, asc, eq, gt, max } from "drizzle-orm";
import { db } from "@/db";
import { appointments, callSignals, users } from "@/db/schema";
import { visitOpen } from "@/lib/visit";
import { audit } from "./audit";
import type { User } from "./auth/service";
import { notify } from "./notify";

/** The visit, only for its patient or its clinician, and only around its time. */
export async function visitFor(user: User, id: string) {
  const [a] = await db.select().from(appointments).where(eq(appointments.id, id));
  if (!a || a.mode !== "VIRTUAL" || (a.patientId !== user.id && a.practitionerId !== user.id)) return null;
  const otherId = a.patientId === user.id ? a.practitionerId : a.patientId, [o] = await db.select({ name: users.name }).from(users).where(eq(users.id, otherId));
  return { a, otherId, other: o?.name ?? "", lead: a.practitionerId === user.id, open: visitOpen({ ...a, demo: user.demo }) };
}
/** Passes connection set-up between the two browsers. The sound and picture go directly between them, encrypted, never through here. */
export async function exchange(user: User, id: string, since: number, send: Record<string, unknown>[]) {
  const v = await visitFor(user, id);
  if (!v?.open) return null;
  if (send.length) {
    await db.insert(callSignals).values(send.map((data) => ({ appointmentId: id, fromId: user.id, data })));
    if (send.some((s) => s.t === "hello" && !s.re)) { await audit({ actor: user, action: "visit.joined", subject: ["appointment", id] }); await notify(v.otherId, "Your video visit is open", `${user.name} is waiting in the video visit.`, `/visit/${id}`, { once: 10, email: false }); }
  }
  if (since < 0) { const [m] = await db.select({ n: max(callSignals.id) }).from(callSignals).where(eq(callSignals.appointmentId, id)); return { last: m.n ?? 0, signals: [] }; }
  const rows = await db.select().from(callSignals).where(and(eq(callSignals.appointmentId, id), gt(callSignals.id, since))).orderBy(asc(callSignals.id)).limit(200);
  return { last: rows.at(-1)?.id ?? since, signals: rows.filter((r) => r.fromId !== user.id).map((r) => r.data) };
}
/** Free public servers tell each browser its own address. A relay (TURN) is needed on strict networks: set TURN_URL, TURN_USERNAME and TURN_PASSWORD. */
export const iceServers = (): RTCIceServer[] => [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }, ...(process.env.TURN_URL ? [{ urls: process.env.TURN_URL.split(","), username: process.env.TURN_USERNAME, credential: process.env.TURN_PASSWORD }] : [])];
