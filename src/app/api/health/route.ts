import { sql as raw } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
export const dynamic = "force-dynamic";
/** For an uptime monitor. Says only whether the site and its data answer. */
export async function GET() {
  try { await db.execute(raw`select 1`); return Response.json({ ok: true, data: accountsOpen ? "database" : "built-in copy" }, { headers: { "cache-control": "no-store" } }); }
  catch { return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
