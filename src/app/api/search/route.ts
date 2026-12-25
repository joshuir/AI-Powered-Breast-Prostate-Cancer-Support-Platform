import { NextResponse, after } from "next/server";
import { z } from "zod";
import { clientIp, current } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { count, safeSearchTerm } from "@/server/counts";
import { didYouMean, intentOf, KINDS, search, suggest } from "@/server/search";

const Body = z.object({ q: z.string().max(200), kind: z.string().max(20).optional(), specialty: z.string().max(60).optional(), system: z.string().max(40).optional(), quick: z.boolean().optional() });

/** POST, so what people search for never appears in a web address, a server log or another site's records. */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Check your search and try again" }, { status: 400 });
  if (!(await allow(`search:${await clientIp()}`, 150, 1))) return NextResponse.json({ error: "Too many searches. Wait a minute and try again." }, { status: 429 });
  const s = await current(), { q, kind, specialty, system, quick } = body.data;
  const [hits, complete] = await Promise.all([search(q, s?.stage === "READY" ? s.user : null, { kind: kind || undefined, specialty: specialty || undefined, system: system || undefined, limit: quick ? 6 : 40 }), quick ? suggest(q) : Promise.resolve([])]);
  const suggestion = hits.length < 3 || (hits[0]?.score ?? 0) < 1 ? await didYouMean(q) : null;
  if (!quick && !kind && !specialty) {
    const term = safeSearchTerm(q);
    if (term) after(() => count(hits.length ? "search" : "search_empty", term));
  }
  return NextResponse.json({ hits, suggestion, kinds: KINDS, complete, intent: intentOf(q) });
}
