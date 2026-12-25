import { NextResponse } from "next/server";
import { clientIp, current } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { runAssessment } from "@/server/assess";

/** POST only, same site only. Answers never appear in a web address or a log. */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && process.env.APP_URL && new URL(origin).host !== new URL(process.env.APP_URL).host && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!(await allow(`assess:${await clientIp()}`, 12, 60))) return NextResponse.json({ error: "Too many checks in a short time. Please wait an hour. If you are worried, see a health worker." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const s = await current();
  const r = await runAssessment(body, s?.stage === "READY" ? s.user : null);
  return r.ok ? NextResponse.json(r.result, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: r.error }, { status: 400 });
}
