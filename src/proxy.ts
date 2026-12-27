import { NextResponse, type NextRequest } from "next/server";

const PRIVATE = /^\/(account|staff|clinic|visit|sign-in|register|setup|confirm|new-password|forgot-password|two-step|api)(\/|$)/;

/** Adds a fresh security policy to every page, and keeps private pages out of caches and search engines. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const isPrivate = PRIVATE.test(req.nextUrl.pathname);
  const ga = process.env.GA_ID && !isPrivate;
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data:${ga ? " https://*.google-analytics.com" : ""}`,
    "font-src 'self'",
    `connect-src 'self'${ga ? " https://*.google-analytics.com https://*.analytics.google.com" : ""}${dev ? " ws:" : ""}`,
    // Only the hospital finder shows a Google map. Every page allows it, because links between pages do not load a new policy
    `frame-src https://www.google.com https://maps.google.com`,
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  if (isPrivate) {
    res.headers.set("x-robots-tag", "noindex, nofollow, noarchive");
    res.headers.set("cache-control", "no-store");
  } else if (process.env.SITE_INDEXABLE !== "true") res.headers.set("x-robots-tag", "noindex");
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg).*)"] };
