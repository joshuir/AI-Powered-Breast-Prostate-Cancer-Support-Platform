import type { MetadataRoute } from "next";
export const dynamic = "force-dynamic";
/** Private pages are also protected by sign-in and a noindex header. This file alone protects nothing. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_INDEXABLE !== "true") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/account", "/staff", "/clinic", "/api", "/two-step", "/setup"] }, sitemap: `${process.env.APP_URL}/sitemap.xml` };
}
