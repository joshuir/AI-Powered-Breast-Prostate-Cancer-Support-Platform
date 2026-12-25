import { timingSafeEqual } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { appointments } from "@/db/schema";
import { dueReminders, namesOf } from "@/server/booking";
import { notify } from "@/server/notify";

export const dynamic = "force-dynamic";
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(d);

/** Daily appointment reminders. Vercel Cron calls this with the CRON_SECRET. Refused when the secret is not set. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, got = req.headers.get("authorization") ?? "";
  const ok = secret && got.length === `Bearer ${secret}`.length && timingSafeEqual(Buffer.from(got), Buffer.from(`Bearer ${secret}`));
  if (!ok) return new Response("Not allowed", { status: 401 });
  if (!accountsOpen) return Response.json({ sent: 0 });
  const due = await dueReminders(), names = await namesOf(due.map((a) => a.practitionerId));
  let sent = 0;
  for (const a of due) {
    const [claimed] = await db.update(appointments).set({ reminderSentAt: new Date() }).where(and(eq(appointments.id, a.id), isNull(appointments.reminderSentAt))).returning({ id: appointments.id });
    if (!claimed) continue; // another run took it
    const how = a.mode === "VIRTUAL" ? "online" : `in person${a.location ? ` at ${a.location}` : ""}`;
    await notify(a.patientId, "Appointment reminder", `Your ${how} appointment with ${names.get(a.practitionerId)} is on ${when(a.startsAt)} (Accra time).`, "/account/appointments");
    await notify(a.practitionerId, "Appointment reminder", `You have an ${a.mode === "VIRTUAL" ? "online" : "in-person"} appointment on ${when(a.startsAt)} (Accra time).`, "/clinic/schedule");
    sent++;
  }
  return Response.json({ sent });
}
