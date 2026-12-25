import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { geocode } from "@/server/places";
import { sameSite } from "@/server/same-site";

/** Finds a town or address in Ghana. One lookup per request, nothing stored. */
export async function POST(req: Request) {
  const no = sameSite(req); if (no) return no;
  if (!(await allow(`geo:${await clientIp()}`, 30, 10))) return NextResponse.json({ error: "Too many searches. Please wait a few minutes." }, { status: 429 });
  const b = z.object({ q: z.string().min(2).max(120) }).safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Type a town or area" }, { status: 400 });
  const places = await geocode(b.data.q);
  if (!places) return NextResponse.json({ error: "The place search did not answer. Please try again." }, { status: 502 });
  return NextResponse.json({ places }, { headers: { "cache-control": "no-store" } });
}
