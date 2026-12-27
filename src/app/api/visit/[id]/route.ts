import { NextResponse } from "next/server";
import { z } from "zod";
import { dataOpen } from "@/db";
import { current } from "@/server/auth/current";
import { exchange } from "@/server/visits";
const Body = z.object({ since: z.number().int(), send: z.array(z.record(z.string(), z.unknown())).max(60).default([]) });
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const s = await current(), id = (await params).id, text = await req.text();
  if (!dataOpen || s?.stage !== "READY" || !/^[0-9a-f-]{36}$/.test(id) || text.length > 200_000) return NextResponse.json({ error: "Not found" }, { status: 404 });
  let raw: unknown = null; try { raw = JSON.parse(text); } catch { /* handled below */ }
  const b = Body.safeParse(raw);
  if (!b.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const r = await exchange(s.user, id, b.data.since, b.data.send);
  return r ? NextResponse.json(r) : NextResponse.json({ error: "This visit is not open." }, { status: 404 });
}
