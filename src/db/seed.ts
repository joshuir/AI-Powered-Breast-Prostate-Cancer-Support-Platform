import { eq } from "drizzle-orm";
import { db, sql } from ".";
import { articleSources, articles, faqs, glossary, searchDocuments, sources, specialties, specialtyItems, topics, topicSources } from "./schema";
import { CANCERS, CONCEPTS, cancerBody } from "@/content/cancers";
import { DICTIONARY } from "@/content/dictionary";
import { CHECKED_ON, SOURCES } from "@/content/sources";
import { FAQS, GLOSSARY, PAGES, SPECIALTIES } from "@/content/topics";

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const text = (b: { h?: string; p?: string; list?: string[] }[]) => b.map((x) => [x.h, x.p, ...(x.list ?? [])].filter(Boolean).join(". ")).join(" ");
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
      const [r] = await tx.insert(sources).values({ ...s, checkedOn: s.checked ?? CHECKED_ON }).onConflictDoUpdate({ target: sources.key, set: { title: s.title, url: s.url, published: s.published, checkedOn: s.checked ?? CHECKED_ON } }).returning();
      src.set(s.key, r.id);
    }
    const docs: (typeof searchDocuments.$inferInsert)[] = [];
    const spec = new Map<string, string>();
    for (const [i, { topics: list, items, ...s }] of SPECIALTIES.entries()) {
      const [sp] = await tx.insert(specialties).values({ ...s, status: "LIVE", sort: i }).onConflictDoUpdate({ target: specialties.slug, set: { ...s, status: "LIVE" } }).returning();
      spec.set(s.slug, sp.id);
      await tx.delete(specialtyItems).where(eq(specialtyItems.specialtyId, sp.id));
      await tx.insert(specialtyItems).values(Object.entries(items).flatMap(([kind, ls]) => ls.map((label, sort) => ({ specialtyId: sp.id, kind, label, sort }))));
      for (const [sort, t] of list.entries()) {
        const [row] = await tx.insert(topics).values({ ...t, specialtyId: sp.id, sort }).onConflictDoUpdate({ target: [topics.specialtyId, topics.slug], set: { ...t, sort }, setWhere: eq(topics.review, "AWAITING_REVIEW") }).returning();
        if (!row) continue;
        await tx.delete(topicSources).where(eq(topicSources.topicId, row.id));
        const keys = [...new Set(t.body.flatMap((b) => b.cite ?? []))];
        for (const k of keys) if (!src.has(k)) throw new Error(`Unknown source ${k} in ${t.slug}`);
        if (keys.length) await tx.insert(topicSources).values(keys.map((k) => ({ topicId: row.id, sourceId: src.get(k)! })));
        docs.push({ id: `topic:${s.slug}/${t.slug}`, kind: "topic", title: t.title, summary: t.summary, body: t.body.map((b) => [b.h, b.p, ...(b.list ?? [])].filter(Boolean).join(" ")).join(" "), url: `/${s.slug}/${t.slug}`, specialty: s.slug, visibility: "PUBLIC" });
      }
      docs.push({ id: `centre:${s.slug}`, kind: "page", title: s.centreName, summary: s.intro, body: s.name, url: `/${s.slug}`, specialty: s.slug, visibility: "PUBLIC" });
    }
    // Care assignments for any cancer type use this area. It is not a public centre, so it stays DRAFT.
    const general = { slug: "general", name: "Cancer care (all types)", centreName: "Cancer care", intro: "Care for any type of cancer.", theme: "base" };
    await tx.insert(specialties).values({ ...general, status: "DRAFT", sort: 99 }).onConflictDoUpdate({ target: specialties.slug, set: general });
    await tx.delete(glossary);
    const known = new Set([...CANCERS.map((c) => c.slug), ...CONCEPTS.map((c) => c.slug)]);
    for (const g of dictionaryRows()) {
      const article = g.article && known.has(g.article) ? g.article : null;
      await tx.insert(glossary).values({ slug: g.slug, term: g.term, meaning: g.meaning, category: g.category, aliases: g.aliases, related: g.related, article, specialtyId: g.specialty ? spec.get(g.specialty) : undefined, sourceId: g.source ? src.get(g.source) : undefined });
      if (g.source && !src.has(g.source)) throw new Error(`Unknown source ${g.source} for ${g.term}`);
      docs.push({ id: `term:${g.slug}`, kind: "term", title: g.term, summary: g.meaning, body: [g.category, ...g.aliases].join(" "), url: `/dictionary/${g.slug}`, specialty: g.specialty, visibility: "PUBLIC" });
    }
    // Encyclopaedia. Reviewed entries are never overwritten, like topics.
    for (const [sort, c] of [...CANCERS.map((c) => ({ slug: c.slug, kind: "cancer", title: c.name, aliases: c.aliases, system: c.system, summary: c.summary, facts: c.facts, body: cancerBody(c), centre: c.centre ?? null, related: c.related ?? [], src: c.src })),
      ...CONCEPTS.map((c) => ({ slug: c.slug, kind: "concept", title: c.name, aliases: c.aliases, system: "General", summary: c.summary, facts: [] as [string, string][], body: c.body.map((b) => ({ ...b, cite: c.src })), centre: null, related: [] as string[], src: c.src }))].entries()) {
      for (const k of c.src) if (!src.has(k)) throw new Error(`Unknown source ${k} in ${c.slug}`);
      const { src: keys, ...row } = c;
      const [a] = await tx.insert(articles).values({ ...row, sort }).onConflictDoUpdate({ target: articles.slug, set: { ...row, sort }, setWhere: eq(articles.review, "AWAITING_REVIEW") }).returning();
      if (a) { await tx.delete(articleSources).where(eq(articleSources.article, c.slug)); await tx.insert(articleSources).values(keys.map((k) => ({ article: c.slug, sourceId: src.get(k)! }))); }
      const url = `/knowledge/${c.slug}`;
      docs.push({ id: `article:${c.slug}`, kind: c.kind === "cancer" ? "cancer" : "explainer", title: c.title, summary: c.summary, body: [c.aliases.join(" "), text(c.body)].join(" "), url, system: c.system, specialty: c.centre, visibility: "PUBLIC" });
      // Breast and prostate have full centres whose topic pages go deeper, so their sections are not indexed twice.
      if (!c.centre) for (const b of c.body) if (b.id && b.h && b.id !== "overview") docs.push({ id: `section:${c.slug}#${b.id}`, kind: "section", title: `${c.title}: ${b.h.toLowerCase()}`, summary: b.p ?? (b.list ?? []).slice(0, 3).join("; "), body: [c.aliases.join(" "), text([b])].join(" "), url: `${url}#${b.id}`, system: c.system, specialty: c.centre, visibility: "PUBLIC" });
    }
    for (const s of SOURCES) docs.push({ id: `source:${s.key}`, kind: "source", title: s.title, summary: s.organisation, body: s.organisation, url: s.url, visibility: "PUBLIC" });
    await tx.delete(faqs);
    await tx.insert(faqs).values(FAQS.map((f, sort) => ({ ...f, sort })));
    FAQS.forEach((f, i) => docs.push({ id: `faq:${i}`, kind: "faq", title: f.question, summary: f.answer, body: "", url: "/#questions", visibility: "PUBLIC" }));
    PAGES.forEach((p) => docs.push({ id: `page:${p.url}`, kind: "page", ...p, visibility: "PUBLIC" }));
    // Keep embeddings for documents whose words have not changed, so a rebuild does not pay for them again.
    const old = await tx.select({ id: searchDocuments.id, title: searchDocuments.title, summary: searchDocuments.summary, body: searchDocuments.body, embedding: searchDocuments.embedding }).from(searchDocuments).where(eq(searchDocuments.visibility, "PUBLIC"));
    const kept = new Map(old.filter((o) => o.embedding).map((o) => [o.id, o]));
    for (const d of docs) { const o = kept.get(d.id); if (o && o.title === d.title && o.summary === d.summary && o.body === d.body) d.embedding = o.embedding; }
    await tx.delete(searchDocuments).where(eq(searchDocuments.visibility, "PUBLIC"));
    await tx.insert(searchDocuments).values(docs);
  });
}
if (process.argv[1]?.endsWith("seed.ts")) seed().then(() => sql.end()).then(() => console.log("Seeded"), (e) => { console.error(e); process.exit(1); });
