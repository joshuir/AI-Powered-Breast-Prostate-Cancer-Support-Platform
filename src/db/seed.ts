import { eq } from "drizzle-orm";
import { db, sql } from ".";
import { faqs, glossary, searchDocuments, sources, specialties, specialtyItems, topics, topicSources } from "./schema";
import { CHECKED_ON, SOURCES } from "@/content/sources";
import { FAQS, GLOSSARY, PAGES, SPECIALTIES } from "@/content/topics";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Safe to run again. Topics a reviewer has already approved are never overwritten. */
export async function seed() {
  await db.transaction(async (tx) => {
    const src = new Map<string, string>();
    for (const s of SOURCES) {
      const [r] = await tx.insert(sources).values({ ...s, checkedOn: CHECKED_ON }).onConflictDoUpdate({ target: sources.key, set: { title: s.title, url: s.url, published: s.published, checkedOn: CHECKED_ON } }).returning();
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
    await tx.delete(glossary);
    for (const g of GLOSSARY) {
      const slug = slugify(g.term);
      await tx.insert(glossary).values({ slug, term: g.term, meaning: g.meaning, specialtyId: g.specialty && spec.get(g.specialty), sourceId: g.source && src.get(g.source) });
      docs.push({ id: `term:${slug}`, kind: "term", title: g.term, summary: g.meaning, body: "", url: `/resources#${slug}`, specialty: g.specialty, visibility: "PUBLIC" });
    }
    await tx.delete(faqs);
    await tx.insert(faqs).values(FAQS.map((f, sort) => ({ ...f, sort })));
    FAQS.forEach((f, i) => docs.push({ id: `faq:${i}`, kind: "faq", title: f.question, summary: f.answer, body: "", url: "/#questions", visibility: "PUBLIC" }));
    PAGES.forEach((p) => docs.push({ id: `page:${p.url}`, kind: "page", ...p, visibility: "PUBLIC" }));
    await tx.delete(searchDocuments).where(eq(searchDocuments.visibility, "PUBLIC"));
    await tx.insert(searchDocuments).values(docs);
  });
}
if (process.argv[1]?.endsWith("seed.ts")) seed().then(() => sql.end()).then(() => console.log("Seeded"), (e) => { console.error(e); process.exit(1); });
