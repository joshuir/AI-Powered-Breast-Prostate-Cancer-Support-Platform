export const maxDuration = 60;
import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { nearby } from "@/server/places";
import { sameSite } from "@/server/same-site";

const Body = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radius: z.number().min(2).max(50).optional() });
/** Nearby facilities. POST keeps the location out of addresses and logs. Nothing is stored. */
export async function POST(req: Request) {
  const no = sameSite(req); if (no) return no;
  if (!(await allow(`places:${await clientIp()}`, 30, 10))) return NextResponse.json({ error: "Too many searches. Please wait a few minutes." }, { status: 429 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Location not understood" }, { status: 400 });
  // Try the requested area, then a smaller one if the map servers are too busy for it
  const list = (await nearby(b.data.lat, b.data.lng, b.data.radius)) ?? (await nearby(b.data.lat, b.data.lng, 8));
  if (!list) return NextResponse.json({ error: "The map service did not answer. Please try again, or call 112 in an emergency." }, { status: 502 });
  return NextResponse.json({ facilities: list }, { headers: { "cache-control": "no-store" } });
}
