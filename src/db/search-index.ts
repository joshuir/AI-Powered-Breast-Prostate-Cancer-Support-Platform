import { asc, eq } from "drizzle-orm";
import { PAGES } from "@/content/topics";
import type { db as Database } from ".";
import { articles, faqs, glossary, searchDocuments, sources, specialties, topics, type Block } from "./schema";

type Tx = Parameters<Parameters<typeof Database.transaction>[0]>[0] | typeof Database;
const text = (b: Block[]) => b.map((x) => [x.h, x.p, ...(x.list ?? [])].filter(Boolean).join(". ")).join(" ");
/** Builds the public search index from what is in the database now, so staff edits are searchable at once. */
export async function rebuildIndex(tx: Tx) {
  const [specs, tops, words, arts, qs, src] = await Promise.all([
    tx.select().from(specialties).where(eq(specialties.status, "LIVE")).orderBy(asc(specialties.sort)), tx.select().from(topics).where(eq(topics.hidden, false)).orderBy(asc(topics.sort)),
    tx.select().from(glossary).where(eq(glossary.hidden, false)), tx.select().from(articles).where(eq(articles.hidden, false)).orderBy(asc(articles.sort)), tx.select().from(faqs).where(eq(faqs.hidden, false)).orderBy(asc(faqs.sort)), tx.select().from(sources),
  ]);
  const docs: (typeof searchDocuments.$inferInsert)[] = [], add = (d: Omit<typeof searchDocuments.$inferInsert, "visibility">) => docs.push({ ...d, visibility: "PUBLIC" }), slug = new Map(specs.map((s) => [s.id, s.slug]));
  for (const s of specs) add({ id: `centre:${s.slug}`, kind: "page", title: s.centreName, summary: s.intro, body: s.name, url: `/${s.slug}`, specialty: s.slug });
  for (const t of tops) { const s = slug.get(t.specialtyId); if (s) add({ id: `topic:${s}/${t.slug}`, kind: "topic", title: t.title, summary: t.summary, body: text(t.body), url: `/${s}/${t.slug}`, specialty: s }); }
  for (const g of words) add({ id: `term:${g.slug}`, kind: "term", title: g.term, summary: g.meaning, body: [g.category, ...g.aliases].join(" "), url: `/dictionary/${g.slug}`, specialty: g.specialtyId ? slug.get(g.specialtyId) : undefined });
  for (const c of arts) {
    const url = `/knowledge/${c.slug}`;
    add({ id: `article:${c.slug}`, kind: c.kind === "cancer" ? "cancer" : "explainer", title: c.title, summary: c.summary, body: [c.aliases.join(" "), text(c.body)].join(" "), url, system: c.system, specialty: c.centre });
    // Breast and prostate have full centres whose topic pages go deeper, so their sections are not indexed twice.
    if (!c.centre) for (const b of c.body) if (b.id && b.h && b.id !== "overview") add({ id: `section:${c.slug}#${b.id}`, kind: "section", title: `${c.title}: ${b.h.toLowerCase()}`, summary: b.p ?? (b.list ?? []).slice(0, 3).join("; "), body: [c.aliases.join(" "), text([b])].join(" "), url: `${url}#${b.id}`, system: c.system, specialty: c.centre });
  }
  for (const s of src) add({ id: `source:${s.key}`, kind: "source", title: s.title, summary: s.organisation, body: s.organisation, url: s.url });
  qs.forEach((f) => add({ id: `faq:${f.id}`, kind: "faq", title: f.question, summary: f.answer, body: "", url: "/#questions" }));
  PAGES.forEach((p) => add({ id: `page:${p.url}`, kind: "page", ...p }));
  // Keep vectors for documents whose words have not changed, so a rebuild does not pay for them again.
  const kept = new Map((await tx.select({ id: searchDocuments.id, title: searchDocuments.title, summary: searchDocuments.summary, body: searchDocuments.body, embedding: searchDocuments.embedding, meaning: searchDocuments.meaning }).from(searchDocuments).where(eq(searchDocuments.visibility, "PUBLIC"))).map((o) => [o.id, o]));
  for (const d of docs) { const o = kept.get(d.id); if (!o) continue; d.meaning = o.meaning; if (o.title === d.title && o.summary === d.summary && o.body === d.body) d.embedding = o.embedding; }
  await tx.delete(searchDocuments).where(eq(searchDocuments.visibility, "PUBLIC"));
  await tx.insert(searchDocuments).values(docs);
}
