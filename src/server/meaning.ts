import "server-only";
import { inArray, sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { searchDocuments, searchWords } from "@/db/schema";

/**
 * Search by meaning, without any outside service.
 * At build time we learn from our own pages which words appear in the same kinds of places (latent semantic analysis),
 * so "yellow eyes" can reach the liver pages although that page may use other words. With an OpenAI key,
 * search.ts uses OpenAI's vectors as well.
 */
const DIM = 64;
const STOP = new Set("a an and are as at be been but by can could did do does for from get had has have he her his how i if in into is it its may me more most my no not of on one or our she should so some such than that the their them then there these they this to too up use used very was we were what when where which who why will with without would you your people usually often many other also called help cancer cancers".split(" "));
export const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(sses)$/, "ss").replace(/([^s])s$/, "$1").replace(/(ing|ed)$/, (m, _s, i: number) => (i > 3 ? "" : m)).replace(/ness$|ment$/, "");
export const tokens = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const unit = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };

export async function learnMeaning() {
  const docs = await db.select({ id: searchDocuments.id, title: searchDocuments.title, summary: searchDocuments.summary, body: searchDocuments.body }).from(searchDocuments).where(raw`${searchDocuments.visibility} = 'PUBLIC' and ${searchDocuments.kind} <> 'source'`);
  const bags = docs.map((d) => { const m = new Map<string, number>(); for (const [t, k] of [[d.title, 3], [d.summary, 2], [d.body, 1]] as const) for (const w of tokens(t)) m.set(w, (m.get(w) ?? 0) + k); return m; });
  const df = new Map<string, number>(); for (const b of bags) for (const w of b.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  const words = [...df].filter(([, n]) => n > 1 && n < docs.length * 0.4).map(([w]) => w), at = new Map(words.map((w, i) => [w, i])), idf = words.map((w) => Math.log(docs.length / df.get(w)!));
  // rows: documents as lists of [word, weight], each scaled to length 1
  const rows = bags.map((b) => { const r = [...b].filter(([w]) => at.has(w)).map(([w, n]) => [at.get(w)!, (1 + Math.log(n)) * idf[at.get(w)!]] as [number, number]), n = Math.hypot(...r.map((x) => x[1])) || 1; return r.map(([i, x]) => [i, x / n] as [number, number]); });
  // truncated decomposition by repeated multiplication, from a fixed start so every build gives the same result
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5, W = words.length, K = DIM + 8;
  let V: Float64Array[] = Array.from({ length: K }, () => Float64Array.from({ length: W }, rnd));
  const ortho = (Q: Float64Array[]) => { for (let a = 0; a < Q.length; a++) { for (let b = 0; b < a; b++) { let d = 0; for (let i = 0; i < W; i++) d += Q[a][i] * Q[b][i]; for (let i = 0; i < W; i++) Q[a][i] -= d * Q[b][i]; } let n = 0; for (const x of Q[a]) n += x * x; n = Math.sqrt(n) || 1; for (let i = 0; i < W; i++) Q[a][i] /= n; } return Q; };
  ortho(V);
  for (let pass = 0; pass < 14; pass++) V = ortho(V.map((v) => { const o = new Float64Array(W); for (const r of rows) { let d = 0; for (const [i, x] of r) d += x * v[i]; if (d) for (const [i, x] of r) o[i] += x * d; } return o; }));
  const vec = words.map((_, i) => V.slice(0, DIM).map((v) => v[i] * idf[i]));
  const round = (v: number[]) => v.map((x) => Math.round(x * 1e4) / 1e4);
  await db.transaction(async (tx) => {
    await tx.delete(searchWords);
    for (let i = 0; i < words.length; i += 500) await tx.insert(searchWords).values(words.slice(i, i + 500).map((word, j) => ({ word, v: round(vec[i + j]) })));
    for (const [n, r] of rows.entries()) { const o = Array(DIM).fill(0) as number[]; for (const [i, x] of r) for (let k = 0; k < DIM; k++) o[k] += x * V[k][i]; await tx.update(searchDocuments).set({ meaning: round(unit(o)) }).where(raw`${searchDocuments.id} = ${docs[n].id}`); }
  });
  return { documents: docs.length, words: words.length };
}
type Near = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null; system: string | null; s: number };
const memo = globalThis as unknown as { __mean?: { at: number; rows: (Near & { v: number[] })[] } };
/** The public pages closest in meaning to a question. */
export async function near(q: string, k = 12): Promise<Near[]> {
  const ws = [...new Set(tokens(q))]; if (!ws.length) return [];
  const known = await db.select().from(searchWords).where(inArray(searchWords.word, ws));
  if (!known.length) return [];
  if (!memo.__mean || Date.now() - memo.__mean.at > 300_000) memo.__mean = { at: Date.now(), rows: [...await db.execute<Near & { v: number[] }>(raw`select id, kind, title, summary, url, specialty, system, meaning v from search_documents where visibility = 'PUBLIC' and meaning is not null and kind <> 'page'`)] };
  const v = unit(known.reduce((o, w) => o.map((x, i) => x + w.v[i]), Array(DIM).fill(0) as number[]));
  return memo.__mean.rows.map(({ v: d, ...r }) => ({ ...r, s: d.reduce((n, x, i) => n + x * v[i], 0) })).filter((r) => r.s > 0.35).sort((a, b) => b.s - a.s).slice(0, k);
}
export const forgetMeaning = () => { memo.__mean = undefined; };
