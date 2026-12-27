import { timingSafeEqual } from "node:crypto";
import { accountsOpen, dataOpen } from "@/db";
import { checkSources } from "@/server/freshness";
import { housekeeping } from "@/server/housekeeping";
import { planMissing, runDue } from "@/server/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/**
 * The daily run: appointment reminders, follow-up reminders, closed accounts, old data and a check of our medical sources.
 * Safe to call as often as you like, because each reminder goes out once. Needs the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, got = req.headers.get("authorization") ?? "";
  const ok = secret && got.length === `Bearer ${secret}`.length && timingSafeEqual(Buffer.from(got), Buffer.from(`Bearer ${secret}`));
  if (!ok) return new Response("Not allowed", { status: 401 });
  if (!dataOpen) return Response.json({ sent: 0 });
  await planMissing();
  const sent = await runDue(), kept = await housekeeping();
  const sources = accountsOpen ? await checkSources(24).catch((e) => { console.error("Source check failed:", (e as Error).message); return null; }) : null;
  return Response.json({ sent, ...kept, sources });
}
