import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { papers } from "@/server/research";

const Body = z.object({ q: z.string().trim().min(2).max(200), sort: z.enum(["best", "new"]) });
/** Published papers for a search. Our server asks Europe PMC, so it never learns who searched. */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Check your search and try again" }, { status: 400 });
  if (!(await allow(`research:${await clientIp()}`, 40, 10))) return NextResponse.json({ error: "Too many searches. Wait a few minutes and try again." }, { status: 429 });
  try { return NextResponse.json({ papers: await papers(b.data.q, b.data.sort) }); }
  catch (e) { console.error("Research search failed:", (e as Error).message); return NextResponse.json({ error: "The research database is not answering right now. Use the links beside the results." }, { status: 502 }); }
}
