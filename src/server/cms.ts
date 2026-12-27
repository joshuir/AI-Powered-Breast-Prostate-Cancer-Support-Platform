import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, inArray, sql as raw } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rebuildIndex } from "@/db/search-index";
import { articles, articleSources, contentRevisions, faqs, glossary, siteSettings, sources, specialties, topics, topicSources, users, type Block } from "@/db/schema";
import { audit } from "./audit";
import { forgetMeaning, learnMeaning } from "./meaning";

/** Everything staff can write without a developer. Each save keeps the version before it, so any change can be undone. */
export const CMS_KINDS = { article: "Encyclopaedia", topic: "Breast and prostate guides", term: "Dictionary", faq: "Common questions", source: "Sources" } as const;
export type CmsKind = keyof typeof CMS_KINDS;
export const isKind = (k: string): k is CmsKind => k in CMS_KINDS;
export type Editor = { id: string; name: string; role: (typeof users.$inferSelect)["role"] };

const line = (max: number, m = "Fill this in") => z.string().trim().min(1, m).max(max, `Use ${max} characters or fewer`), list = z.array(z.string().trim().min(1).max(600)).max(40);
const block = z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(), h: z.string().trim().max(160).optional(), p: z.string().trim().max(4000).optional(), list: list.optional(), urgent: z.boolean().optional(), cite: z.array(z.string().max(80)).max(12).optional() })
  .transform((b): Block => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && !v.length))) as Block);
const blocks = z.array(block).min(1, "Add at least one section").max(40).refine((bs) => bs.every((b) => b.p || b.list?.length || b.h), "One section is empty. Write something in it or remove it").refine((bs) => bs.some((b) => b.cite?.length), "Choose at least one source, so readers can check the facts");
export const SHAPES = {
  article: z.object({ title: line(120), kind: z.enum(["cancer", "concept"]), system: line(60), aliases: list, summary: line(500), facts: z.array(z.tuple([line(60), line(200)])).max(12), related: z.array(z.string().max(80)).max(12), body: blocks }),
  topic: z.object({ specialtyId: z.string().uuid(), title: line(160), group: z.enum(["Understand", "Find out", "Treat and recover"]), summary: line(500), body: blocks }),
  term: z.object({ term: line(100), meaning: line(800), category: line(60), aliases: list, article: z.string().max(80).nullable(), sourceId: z.string().uuid("Choose the source of this meaning") }),
  faq: z.object({ question: line(200), answer: line(1200) }),
  source: z.object({ title: line(200), organisation: line(120), url: z.string().trim().url("Enter the full address, starting with https://").startsWith("https://", "Use an address that starts with https://").max(500), published: z.string().trim().max(60).nullable(), checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date you last read it") }),
};
export const slugOf = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
const FIELDS: Record<CmsKind, string[]> = { article: ["title", "kind", "system", "aliases", "summary", "facts", "related", "body"], topic: ["specialtyId", "title", "group", "summary", "body"], term: ["term", "meaning", "category", "aliases", "article", "sourceId"], faq: ["question", "answer"], source: ["title", "organisation", "url", "published", "checkedOn"] };
type Row = Record<string, unknown> & { hidden?: boolean; review?: string; version?: number; editedAt: Date | null };
export async function getItem(kind: CmsKind, ref: string): Promise<Row | null> {
  const uuid = z.string().uuid().safeParse(ref).success;
  if (["topic", "faq", "source"].includes(kind) && !uuid) return null;
  const [r] = kind === "article" ? await db.select().from(articles).where(eq(articles.slug, ref)) : kind === "topic" ? await db.select().from(topics).where(eq(topics.id, ref)) : kind === "term" ? await db.select().from(glossary).where(eq(glossary.slug, ref)) : kind === "faq" ? await db.select().from(faqs).where(eq(faqs.id, ref)) : await db.select().from(sources).where(eq(sources.id, ref));
  return (r as Row | undefined) ?? null;
}
const picked = (kind: CmsKind, r: Row) => Object.fromEntries(FIELDS[kind].map((f) => [f, r[f] ?? null]));

export type Listed = { ref: string; title: string; note: string; review: string | null; hidden: boolean; url: string | null; reviewer: string | null; reviewedAt: Date | null; edited: boolean };
export async function listItems(kind: CmsKind): Promise<Listed[]> {
  if (kind === "article") return (await db.select({ a: articles, u: users.name }).from(articles).leftJoin(users, eq(users.id, articles.reviewedBy)).orderBy(asc(articles.sort), asc(articles.title))).map(({ a, u }) => ({ ref: a.slug, title: a.title, note: `${a.kind === "cancer" ? a.system : "Explainer"}. Version ${a.version}`, review: a.review, hidden: a.hidden, url: `/knowledge/${a.slug}`, reviewer: u, reviewedAt: a.reviewedAt, edited: Boolean(a.editedAt) }));
  if (kind === "topic") return (await db.select({ t: topics, s: specialties, u: users.name }).from(topics).innerJoin(specialties, eq(specialties.id, topics.specialtyId)).leftJoin(users, eq(users.id, topics.reviewedBy)).orderBy(asc(specialties.sort), asc(topics.sort))).map(({ t, s, u }) => ({ ref: t.id, title: t.title, note: `${s.name}, ${t.group.toLowerCase()}. Version ${t.version}`, review: t.review, hidden: t.hidden, url: `/${s.slug}/${t.slug}`, reviewer: u, reviewedAt: t.reviewedAt, edited: Boolean(t.editedAt) }));
  if (kind === "term") return (await db.select().from(glossary).orderBy(asc(glossary.term))).map((g) => ({ ref: g.slug, title: g.term, note: g.meaning, review: null, hidden: g.hidden, url: `/dictionary/${g.slug}`, reviewer: null, reviewedAt: null, edited: Boolean(g.editedAt) }));
  if (kind === "faq") return (await db.select().from(faqs).orderBy(asc(faqs.sort))).map((f) => ({ ref: f.id, title: f.question, note: f.answer, review: null, hidden: f.hidden, url: "/#questions", reviewer: null, reviewedAt: null, edited: Boolean(f.editedAt) }));
  return (await db.select().from(sources).orderBy(asc(sources.organisation), asc(sources.title))).map((s) => ({ ref: s.id, title: s.title, note: `${s.organisation}. Last read ${s.checkedOn}`, review: null, hidden: false, url: s.url, reviewer: null, reviewedAt: null, edited: Boolean(s.editedAt) }));
}
export const history = (kind: string, ref: string) => db.select({ id: contentRevisions.id, author: contentRevisions.author, note: contentRevisions.note, createdAt: contentRevisions.createdAt }).from(contentRevisions).where(and(eq(contentRevisions.kind, kind), eq(contentRevisions.ref, ref))).orderBy(desc(contentRevisions.createdAt)).limit(30);
/** Learns word meanings again after a change. Search keeps working meanwhile. */
export async function relearn() { await learnMeaning(); forgetMeaning(); }

export type Saved = { ok: true; ref: string } | { ok: false; errors: Record<string, string>; message: string };
export async function saveItem(actor: Editor, kind: CmsKind, ref: string | null, input: unknown, note = ""): Promise<Saved> {
  const p = SHAPES[kind].safeParse(input);
  if (!p.success) { const errors: Record<string, string> = {}; for (const i of p.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message; return { ok: false, errors, message: "Please check the marked answers." }; }
  const bad = (field: string, message: string): Saved => ({ ok: false, errors: { [field]: message }, message });
  const data = p.data as Record<string, unknown>, now = new Date(), old = ref ? await getItem(kind, ref) : null;
  if (ref && !old) return bad("form", "This item no longer exists.");
  const cites = "body" in data ? [...new Set((data.body as Block[]).flatMap((b) => b.cite ?? []))] : [];
  const refs = cites.length ? await db.select({ id: sources.id, key: sources.key }).from(sources).where(inArray(sources.key, cites)) : [];
  if (refs.length < cites.length) return bad("body", "One of the chosen sources no longer exists. Choose it again.");
  const next = { ...data, editedAt: now }, fresh = { ...next, version: Number(old?.version ?? 0) + 1, review: "AWAITING_REVIEW" as const, reviewedBy: null, reviewedAt: null };
  const id = await db.transaction(async (tx): Promise<string | null> => {
    if (old) await tx.insert(contentRevisions).values({ kind, ref: ref!, data: picked(kind, old), authorId: actor.id, author: actor.name, note });
    let out = ref!;
    if (kind === "article") {
      if (old) await tx.update(articles).set(fresh as never).where(eq(articles.slug, ref!));
      else { out = slugOf(String(data.title)); const r = await tx.insert(articles).values({ ...fresh, slug: out, sort: 500 } as never).onConflictDoNothing().returning({ s: articles.slug }); if (!out || !r.length) return null; }
      await tx.delete(articleSources).where(eq(articleSources.article, out)); if (refs.length) await tx.insert(articleSources).values(refs.map((r) => ({ article: out, sourceId: r.id })));
    } else if (kind === "topic") {
      if (old) await tx.update(topics).set(fresh as never).where(eq(topics.id, ref!));
      else { const r = await tx.insert(topics).values({ ...fresh, slug: slugOf(String(data.title)), sort: 500 } as never).onConflictDoNothing().returning({ id: topics.id }); if (!r.length) return null; out = r[0].id; }
      await tx.delete(topicSources).where(eq(topicSources.topicId, out)); if (refs.length) await tx.insert(topicSources).values(refs.map((r) => ({ topicId: out, sourceId: r.id })));
    } else if (kind === "term") {
      if (old) await tx.update(glossary).set(next as never).where(eq(glossary.slug, ref!));
      else { out = slugOf(String(data.term)); const r = await tx.insert(glossary).values({ ...next, slug: out } as never).onConflictDoNothing().returning({ s: glossary.slug }); if (!out || !r.length) return null; }
    } else if (kind === "faq") { if (old) await tx.update(faqs).set(next as never).where(eq(faqs.id, ref!)); else out = (await tx.insert(faqs).values({ ...next, sort: 500, seedKey: String(data.question) } as never).returning({ id: faqs.id }))[0].id; }
    else if (old) await tx.update(sources).set({ ...next, ...(data.checkedOn !== old.checkedOn || data.url !== old.url ? { changedAt: null, stamp: null, linkState: null } : {}) } as never).where(eq(sources.id, ref!));
    else { const r = await tx.insert(sources).values({ ...next, key: slugOf(`${data.organisation}-${data.title}`) } as never).onConflictDoNothing().returning({ id: sources.id }); if (!r.length) return null; out = r[0].id; }
    await rebuildIndex(tx);
    return out;
  });
  if (!id) return bad(kind === "term" ? "term" : "title", "Something with this name already exists. Edit that one, or choose another name.");
  await audit({ actor, action: old ? "content.edited" : "content.created", subject: [kind, id], detail: { title: String(data.title ?? data.term ?? data.question ?? "").slice(0, 120) } });
  return { ok: true, ref: id };
}
export async function setHidden(actor: Editor, kind: CmsKind, ref: string, hidden: boolean) {
  if (!(await getItem(kind, ref)) || kind === "source") return;
  const set = { hidden, editedAt: new Date() };
  await db.transaction(async (tx) => {
    if (kind === "article") await tx.update(articles).set(set).where(eq(articles.slug, ref)); else if (kind === "topic") await tx.update(topics).set(set).where(eq(topics.id, ref)); else if (kind === "term") await tx.update(glossary).set(set).where(eq(glossary.slug, ref)); else await tx.update(faqs).set(set).where(eq(faqs.id, ref));
    await rebuildIndex(tx);
  });
  await audit({ actor, action: hidden ? "content.hidden" : "content.shown", subject: [kind, ref] });
}
export async function restore(actor: Editor, revisionId: string): Promise<Saved> {
  const [r] = await db.select().from(contentRevisions).where(eq(contentRevisions.id, revisionId));
  if (!r || !isKind(r.kind)) return { ok: false, errors: {}, message: "That version was not found." };
  return saveItem(actor, r.kind, r.ref, r.data, "Went back to an earlier version");
}
export async function review(actor: Editor, kind: "article" | "topic", ref: string, approve: boolean) {
  const row = await getItem(kind, ref); if (!row) return;
  const set = approve ? { review: "APPROVED" as const, reviewedBy: actor.id, reviewedAt: new Date() } : { review: "OUTDATED" as const, reviewedBy: null, reviewedAt: null };
  if (kind === "article") await db.update(articles).set(set).where(eq(articles.slug, ref)); else await db.update(topics).set(set).where(eq(topics.id, ref));
  await audit({ actor, action: approve ? "content.approved" : "content.marked_outdated", subject: [kind, ref], detail: { version: Number(row.version) } });
}

/** Words on the website itself. An empty value means the standard words are used. */
export const SETTINGS: { key: string; label: string; hint: string; rows?: number; max: number; standard: string }[] = [
  { key: "announcement", label: "Announcement", hint: "A line shown at the top of every public page. Leave it empty for none.", max: 200, standard: "" },
  { key: "hero.title", label: "Home page heading", hint: "The first line of the main heading.", max: 60, standard: "Understand cancer." },
  { key: "hero.accent", label: "Home page heading, second line", hint: "Shown in light blue.", max: 40, standard: "Act early." },
  { key: "hero.text", label: "Home page introduction", hint: "One or two short sentences.", rows: 3, max: 240, standard: "" },
  { key: "contact.email", label: "Contact email", hint: "Shown on the contact page.", max: 120, standard: "" },
  { key: "contact.phone", label: "Contact phone", hint: "Shown on the contact page.", max: 40, standard: "" },
  { key: "contact.address", label: "Address", hint: "Shown on the contact page.", rows: 2, max: 240, standard: "" },
];
export const settings = cache(async (): Promise<Record<string, string>> => { const rows = await db.select().from(siteSettings).catch(() => []); return Object.fromEntries(SETTINGS.map((s) => [s.key, rows.find((r) => r.key === s.key)?.value || s.standard])); });
export async function saveSettings(actor: Editor, input: Record<string, string>): Promise<Record<string, string>> {
  const errors: Record<string, string> = {}, clean = SETTINGS.map((s) => [s.key, (input[s.key] ?? "").trim(), s] as const);
  for (const [k, v, s] of clean) if (v.length > s.max) errors[k] = `Use ${s.max} characters or fewer`; else if (k === "contact.email" && v && !z.string().email().safeParse(v).success) errors[k] = "Enter an email like name@example.com"; else if (k === "contact.phone" && v && !/^[+\d][\d ()-]{5,}$/.test(v)) errors[k] = "Enter a phone number, such as +233 30 000 0000";
  if (Object.keys(errors).length) return errors;
  const rows = await db.select().from(siteSettings), before = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  await db.transaction(async (tx) => { await tx.insert(contentRevisions).values({ kind: "setting", ref: "site", data: before, authorId: actor.id, author: actor.name }); for (const [key, value, s] of clean) { const v = value === s.standard ? "" : value; await tx.insert(siteSettings).values({ key, value: v }).onConflictDoUpdate({ target: siteSettings.key, set: { value: v, updatedAt: raw`now()` } }); } });
  await audit({ actor, action: "settings.saved", subject: ["setting", "site"] });
  return {};
}
