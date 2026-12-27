import "server-only";
import { createHash } from "node:crypto";
import { asc, eq, sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { articles, articleSources, sources, topics, topicSources, users } from "@/db/schema";
import { notify } from "./notify";
import { can } from "./permissions";

/**
 * Keeps medical pages current. Every day we open a share of our sources and note two things:
 * does the page still exist, and has the publisher changed it since we last read it.
 * People decide what to do about it; nothing medical is rewritten automatically.
 */
export const REVIEW_MONTHS = 12;
const headers = { "user-agent": "Mozilla/5.0 (compatible; AnidasoSourceCheck/1.0)", accept: "text/html,application/pdf;q=0.9,*/*;q=0.5" };
export async function look(url: string): Promise<{ state: "ok" | "blocked" | "broken"; stamp: string | null }> {
  try {
    const r = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(12_000) });
    if (r.status === 404 || r.status === 410) return { state: "broken", stamp: null };
    if (!r.ok) return { state: "blocked", stamp: null }; // refused or busy: not proof that the page is gone
    const html = /html/.test(r.headers.get("content-type") ?? "") ? (await r.text()).slice(0, 600_000) : "";
    // The date the publisher gives is the best sign of a real change. Page code changes daily and means nothing.
    const said = html.match(/"dateModified"\s*:\s*"([^"]{8,40})"/i)?.[1] ?? html.match(/<meta[^>]+(?:article:modified_time|last-modified|dcterms\.modified|dc\.date\.modified)[^>]+content="([^"]{8,40})"/i)?.[1]
      ?? html.match(/(?:page last reviewed|last reviewed|last updated|updated|reviewed)\s*:?\s*(?:<[^>]+>\s*)*(\d{1,2}\s+\w+\s+\d{4}|\w+\s+\d{1,2},\s+\d{4})/i)?.[1] ?? (html ? null : r.headers.get("last-modified"));
    return { state: "ok", stamp: said ? createHash("sha256").update(said).digest("hex").slice(0, 16) + "|" + said.slice(0, 40) : null };
  } catch (e) { return { state: (e as Error).name === "TypeError" && /ENOTFOUND/.test(String((e as { cause?: unknown }).cause)) ? "broken" : "blocked", stamp: null }; }
}
export async function checkSources(limit = 20) {
  const rows = await db.select().from(sources).orderBy(raw`${sources.linkCheckedAt} asc nulls first`, asc(sources.key)).limit(limit);
  let changed = 0, broken = 0;
  for (let i = 0; i < rows.length; i += 8) await Promise.all(rows.slice(i, i + 8).map(async (s) => {
    const r = await look(s.url), moved = Boolean(r.stamp && s.stamp && r.stamp !== s.stamp);
    if (moved) changed++; if (r.state === "broken" && s.linkState !== "broken") broken++;
    await db.update(sources).set({ linkState: r.state, linkCheckedAt: new Date(), ...(r.stamp ? { stamp: r.stamp } : {}), ...(moved ? { changedAt: new Date() } : {}) }).where(eq(sources.id, s.id));
  }));
  if (changed || broken) for (const u of await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.status, "ACTIVE"))) if (can(u.role, "content.review")) await notify(u.id, "Medical sources need a look", `${changed} changed and ${broken} no longer open.`, "/staff/content/freshness", { once: 1440 });
  return { checked: rows.length, changed, broken };
}
export async function freshness() {
  const [src, arts, tops, al, tl] = await Promise.all([db.select().from(sources).orderBy(asc(sources.organisation)), db.select({ ref: articles.slug, title: articles.title, reviewedAt: articles.reviewedAt, review: articles.review }).from(articles), db.select({ ref: topics.id, title: topics.title, reviewedAt: topics.reviewedAt, review: topics.review }).from(topics), db.select().from(articleSources), db.select().from(topicSources)]);
  const uses = new Map<string, { kind: string; ref: string; title: string }[]>(), put = (s: string, v: { kind: string; ref: string; title: string }) => uses.set(s, [...(uses.get(s) ?? []), v]);
  for (const l of al) { const a = arts.find((x) => x.ref === l.article); if (a) put(l.sourceId, { kind: "article", ref: a.ref, title: a.title }); }
  for (const l of tl) { const t = tops.find((x) => x.ref === l.topicId); if (t) put(l.sourceId, { kind: "topic", ref: t.ref, title: t.title }); }
  const old = new Date(); old.setMonth(old.getMonth() - REVIEW_MONTHS); const due = old.toISOString().slice(0, 10);
  const rows = src.map((s) => ({ ...s, uses: uses.get(s.id) ?? [], due: s.checkedOn < due }));
  return { rows, attention: rows.filter((s) => s.linkState === "broken" || s.changedAt || s.due), reviewDue: [...arts.map((a) => ({ kind: "article", ...a })), ...tops.map((t) => ({ kind: "topic", ...t }))].filter((x) => x.review === "APPROVED" && x.reviewedAt && x.reviewedAt < old), last: src.reduce<Date | null>((m, s) => (s.linkCheckedAt && (!m || s.linkCheckedAt > m) ? s.linkCheckedAt : m), null) };
}
