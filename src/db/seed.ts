import { and, eq, isNull } from "drizzle-orm";
import { db, sql } from ".";
import { articleSources, articles, faqs, glossary, sources, specialties, specialtyItems, topics, topicSources } from "./schema";
import { EXPLAINERS } from "@/content/explainers";
import { rebuildIndex } from "./search-index";
import { CANCERS, CONCEPTS, cancerBody } from "@/content/cancers";
import { DICTIONARY } from "@/content/dictionary";
import { CHECKED_ON, SOURCES } from "@/content/sources";
import { FAQS, GLOSSARY, PAGES, SPECIALTIES } from "@/content/topics";

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Categories for the words first written in topics.ts. */
const OLD_CATEGORY: Record<string, string> = { "Benign prostatic hyperplasia (BPH)": "Body and cells", Biomarker: "Tests and diagnosis", Biopsy: "Tests and diagnosis", "BRCA1 and BRCA2": "Causes and risk", "Digital rectal examination (DRE)": "Tests and diagnosis", "Ductal carcinoma in situ (DCIS)": "Cancer types", "Gleason score": "Stages and grades", Grade: "Stages and grades", HER2: "Body and cells", Lumpectomy: "Treatment", Mammogram: "Tests and diagnosis", Mastectomy: "Treatment", Metastasis: "Stages and grades", Overdiagnosis: "Research and statistics", Pathologist: "Tests and diagnosis", "PSA (prostate-specific antigen)": "Tests and diagnosis", Stage: "Stages and grades", TNM: "Stages and grades" };

/** Every word in the dictionary, old and new, with links worked out. Exported for tests. */
export function dictionaryRows() {
  const map = new Map<string, { term: string; meaning: string; category: string; source?: string; related: string[]; aliases: string[]; article?: string; specialty?: string }>();
  for (const g of GLOSSARY) map.set(g.term.toLowerCase(), { term: g.term, meaning: g.meaning, category: OLD_CATEGORY[g.term] ?? "General", source: g.source, related: [], aliases: [], specialty: g.specialty, article: g.specialty });
  for (const [term, meaning, category, source, related = [], aliases = [], article] of DICTIONARY) {
    const old = map.get(term.toLowerCase());
    map.set(term.toLowerCase(), { term, meaning, category, source, related, aliases, article, specialty: old?.specialty });
  }
  const bySlug = new Set([...map.values()].map((r) => slugify(r.term)));
  return [...map.values()].map((r) => ({ ...r, slug: slugify(r.term), related: r.related.map(slugify).filter((x) => bySlug.has(x) && x !== slugify(r.term)) }));
}

/** Safe to run again. Topics a reviewer has already approved are never overwritten. */
export async function seed() {
  await db.transaction(async (tx) => {
    const src = new Map<string, string>();
    for (const s of SOURCES) {
      const [r] = await tx.insert(sources).values({ ...s, checkedOn: s.checked ?? CHECKED_ON }).onConflictDoUpdate({ target: sources.key, set: { title: s.title, url: s.url, published: s.published, checkedOn: s.checked ?? CHECKED_ON }, setWhere: isNull(sources.editedAt) }).returning();
      src.set(s.key, r?.id ?? (await tx.select({ id: sources.id }).from(sources).where(eq(sources.key, s.key)))[0].id);
    }
    const spec = new Map<string, string>();
    for (const [i, { topics: list, items, ...s }] of SPECIALTIES.entries()) {
      const [sp] = await tx.insert(specialties).values({ ...s, status: "LIVE", sort: i }).onConflictDoUpdate({ target: specialties.slug, set: { ...s, status: "LIVE" } }).returning();
      spec.set(s.slug, sp.id);
      await tx.delete(specialtyItems).where(eq(specialtyItems.specialtyId, sp.id));
      await tx.insert(specialtyItems).values(Object.entries(items).flatMap(([kind, ls]) => ls.map((label, sort) => ({ specialtyId: sp.id, kind, label, sort }))));
      for (const [sort, t] of list.entries()) {
        const [row] = await tx.insert(topics).values({ ...t, specialtyId: sp.id, sort }).onConflictDoUpdate({ target: [topics.specialtyId, topics.slug], set: { ...t, sort }, setWhere: and(eq(topics.review, "AWAITING_REVIEW"), isNull(topics.editedAt)) }).returning();
        if (!row) continue;
        await tx.delete(topicSources).where(eq(topicSources.topicId, row.id));
        const keys = [...new Set(t.body.flatMap((b) => b.cite ?? []))];
        for (const k of keys) if (!src.has(k)) throw new Error(`Unknown source ${k} in ${t.slug}`);
        if (keys.length) await tx.insert(topicSources).values(keys.map((k) => ({ topicId: row.id, sourceId: src.get(k)! })));
      }
    }
    // Care assignments for any cancer type use this area. It is not a public centre, so it stays DRAFT.
    const general = { slug: "general", name: "Cancer care (all types)", centreName: "Cancer care", intro: "Care for any type of cancer.", theme: "base" };
    await tx.insert(specialties).values({ ...general, status: "DRAFT", sort: 99 }).onConflictDoUpdate({ target: specialties.slug, set: general });
    await tx.delete(glossary).where(isNull(glossary.editedAt)); // words staff have edited stay as they are
    const known = new Set([...CANCERS.map((c) => c.slug), ...CONCEPTS.map((c) => c.slug)]);
    for (const g of dictionaryRows()) {
      const article = g.article && known.has(g.article) ? g.article : null;
      await tx.insert(glossary).values({ slug: g.slug, term: g.term, meaning: g.meaning, category: g.category, aliases: g.aliases, related: g.related, article, specialtyId: g.specialty ? spec.get(g.specialty) : undefined, sourceId: g.source ? src.get(g.source) : undefined }).onConflictDoNothing();
      if (g.source && !src.has(g.source)) throw new Error(`Unknown source ${g.source} for ${g.term}`);
    }
    // Encyclopaedia. Reviewed entries are never overwritten, like topics.
    for (const [sort, c] of [...CANCERS.map((c) => ({ slug: c.slug, kind: "cancer", title: c.name, aliases: c.aliases, system: c.system, summary: c.summary, facts: c.facts, body: cancerBody(c), centre: c.centre ?? null, related: c.related ?? [], src: c.src })),
      ...CONCEPTS.map((c) => ({ slug: c.slug, kind: "concept", title: c.name, aliases: c.aliases, system: "General", summary: c.summary, facts: [] as [string, string][], body: c.body.map((b) => ({ ...b, cite: b.cite ?? (EXPLAINERS.some((e) => e.slug === c.slug) ? undefined : c.src) })), centre: null, related: [] as string[], src: c.src }))].entries()) {
      for (const k of c.src) if (!src.has(k)) throw new Error(`Unknown source ${k} in ${c.slug}`);
      const { src: keys, ...row } = c;
      const [a] = await tx.insert(articles).values({ ...row, sort }).onConflictDoUpdate({ target: articles.slug, set: { ...row, sort }, setWhere: and(eq(articles.review, "AWAITING_REVIEW"), isNull(articles.editedAt)) }).returning();
      if (a) { await tx.delete(articleSources).where(eq(articleSources.article, c.slug)); await tx.insert(articleSources).values(keys.map((k) => ({ article: c.slug, sourceId: src.get(k)! }))); }
    }
    await tx.delete(faqs).where(isNull(faqs.editedAt));
    const edited = new Set((await tx.select({ k: faqs.seedKey }).from(faqs)).map((f) => f.k));
    const fresh = FAQS.map((f, sort) => ({ ...f, sort, seedKey: f.question })).filter((f) => !edited.has(f.seedKey));
    if (fresh.length) await tx.insert(faqs).values(fresh);
    await rebuildIndex(tx);
  });
}
if (process.argv[1]?.endsWith("seed.ts")) seed().then(() => sql.end()).then(() => console.log("Seeded"), (e) => { console.error(e); process.exit(1); });
