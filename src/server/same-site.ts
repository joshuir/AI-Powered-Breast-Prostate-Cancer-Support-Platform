import { NextResponse } from "next/server";
/** Refuses requests from other sites. Returns a response to send, or null to carry on. */
export function sameSite(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host") && (!process.env.APP_URL || new URL(origin).host !== new URL(process.env.APP_URL).host)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  return null;
}
