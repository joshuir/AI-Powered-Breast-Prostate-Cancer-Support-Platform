import type { MetadataRoute } from "next";
import { getSpecialties, getTopics } from "@/server/content";
import { getArticles, getTerms } from "@/server/knowledge";
export const dynamic = "force-dynamic";
/** Lists only pages search engines may show. Medical topics join once a clinician approves them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.SITE_INDEXABLE !== "true") return [];
  const base = process.env.APP_URL!, specs = await getSpecialties();
  const topics = (await Promise.all(specs.map(async (s) => (await getTopics(s.id)).filter((t) => t.review === "APPROVED").map((t) => ({ url: `${base}/${s.slug}/${t.slug}`, lastModified: t.reviewedAt ?? undefined }))))).flat();
  const [arts, terms] = await Promise.all([getArticles(), getTerms()]);
  const entries = arts.filter((a) => a.review === "APPROVED").map((a) => ({ url: `${base}/knowledge/${a.slug}` }));
  return [...entries, ...terms.map((t) => ({ url: `${base}/dictionary/${t.slug}` })), ...["", "/knowledge", "/dictionary", "/specialists", "/hospitals", "/assessment", "/assistant", "/research", "/how-it-works", "/professionals", "/resources", "/about", "/safety", "/privacy", "/terms", "/contact", ...specs.map((s) => `/${s.slug}`)].map((p) => ({ url: base + p })), ...topics];
}
