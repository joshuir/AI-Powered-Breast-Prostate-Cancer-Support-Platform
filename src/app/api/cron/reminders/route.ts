import { timingSafeEqual } from "node:crypto";
import { dataOpen } from "@/db";
import { planMissing, runDue } from "@/server/reminders";

export const dynamic = "force-dynamic";
/** Sends reminders that are due. Safe to call as often as you like: each reminder goes out once. Needs the CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, got = req.headers.get("authorization") ?? "";
  const ok = secret && got.length === `Bearer ${secret}`.length && timingSafeEqual(Buffer.from(got), Buffer.from(`Bearer ${secret}`));
  if (!ok) return new Response("Not allowed", { status: 401 });
  if (!dataOpen) return Response.json({ sent: 0 });
  await planMissing();
  return Response.json({ sent: await runDue() });
}
