import "server-only";
import { cache } from "react";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { articleSources, articles, glossary, sources, users } from "@/db/schema";

export const getArticles = cache(() => db.select({ slug: articles.slug, kind: articles.kind, title: articles.title, system: articles.system, summary: articles.summary, aliases: articles.aliases, review: articles.review }).from(articles).where(eq(articles.hidden, false)).orderBy(asc(articles.title)));

export const getArticle = cache(async (slug: string) => {
  const [a] = await db.select().from(articles).where(eq(articles.slug, slug));
  if (!a || a.hidden) return null;
  const links = await db.select().from(articleSources).where(eq(articleSources.article, slug));
  const found = links.length ? await db.select().from(sources).where(inArray(sources.id, links.map((l) => l.sourceId))) : [];
  const order = [...new Set(a.body.flatMap((b) => b.cite ?? []))];
  const refs = order.map((k) => found.find((f) => f.key === k)!).filter(Boolean);
  const [reviewer] = a.reviewedBy ? await db.select({ name: users.name }).from(users).where(eq(users.id, a.reviewedBy)) : [];
  const words = await db.select({ slug: glossary.slug, term: glossary.term, meaning: glossary.meaning }).from(glossary).where(eq(glossary.article, slug)).orderBy(asc(glossary.term));
  const related = a.related.length ? await db.select({ slug: articles.slug, title: articles.title, summary: articles.summary }).from(articles).where(inArray(articles.slug, a.related)) : [];
  return { article: a, refs, reviewer: reviewer?.name ?? null, words, related };
});

export const getTerms = cache(() => db.select({ slug: glossary.slug, term: glossary.term, meaning: glossary.meaning, category: glossary.category }).from(glossary).where(eq(glossary.hidden, false)).orderBy(asc(glossary.term)));

export const getTerm = cache(async (slug: string) => {
  const [t] = await db.select().from(glossary).where(eq(glossary.slug, slug));
  if (!t || t.hidden) return null;
  const [source] = t.sourceId ? await db.select().from(sources).where(eq(sources.id, t.sourceId)) : [];
  const related = t.related.length ? await db.select({ slug: glossary.slug, term: glossary.term, meaning: glossary.meaning }).from(glossary).where(inArray(glossary.slug, t.related)) : [];
  const [article] = t.article ? await db.select({ slug: articles.slug, title: articles.title }).from(articles).where(eq(articles.slug, t.article)) : [];
  return { term: t, source: source ?? null, related, article: article ?? null };
});

/** First letter used for A to Z lists. Numbers and symbols go under "#". */
export const letterOf = (s: string) => { const c = s.trim()[0]?.toUpperCase() ?? "#"; return /[A-Z]/.test(c) ? c : "#"; };
