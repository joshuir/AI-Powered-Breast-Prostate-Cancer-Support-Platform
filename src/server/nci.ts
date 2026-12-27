import "server-only";

/** Live look-ups in the US National Cancer Institute's public dictionaries, for words our own dictionary does not hold. */
export type Entry = { term: string; meaning: string; url: string; kind: "word" | "drug" };
const BASE = () => process.env.NCI_API_URL ?? "https://webapis.cancer.gov";
const memo = new Map<string, { at: number; v: Entry | null }>();
const slim = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
type Hit = { termName?: string; name?: string; prettyUrlName?: string; termId?: number; definition?: { text?: string }; aliases?: { name?: string }[] };
async function get(path: string): Promise<Hit[]> {
  const r = await fetch(BASE() + path, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`NCI dictionary replied ${r.status}`);
  return ((await r.json()) as { results?: Hit[] }).results ?? [];
}
const short = (t: string) => { const s = t.replace(/\s+/g, " ").match(/[^.]+(?:\.(?=\S)[^.]+)*\.(?=\s|$)/g) ?? [t]; let out = ""; for (const x of s) { if (out && (out + x).length > 480) break; out += x; } return out.trim(); };
export async function lookUp(word: string): Promise<Entry | null> {
  const w = slim(word); if (w.length < 3 || w.length > 60) return null;
  const old = memo.get(w); if (old && Date.now() - old.at < 24 * 3_600_000) return old.v;
  const e = encodeURIComponent(w), same = (h: Hit) => [h.termName, h.name, ...(h.aliases ?? []).map((a) => a.name)].some((n) => n && (slim(n) === w || slim(n) === w.replace(/s$/, "")));
  let v: Entry | null = null;
  const [words, drugs] = await Promise.all([get(`/glossary/v1/Terms/search/Cancer.gov/Patient/en/${e}?matchType=Begins&size=8`), get(`/drugdictionary/v1/Drugs/search?query=${e}&matchType=Begins&size=8`).catch(() => [])]);
  const a = words.find(same), d = drugs.find(same);
  if (a?.definition?.text) v = { term: a.termName!, meaning: short(a.definition.text), url: `https://www.cancer.gov/publications/dictionaries/cancer-terms/def/${encodeURIComponent(a.prettyUrlName ?? String(a.termId))}`, kind: /^(a|an|the) [\w\s-]{0,30}\b(drug|substance|medicine|combination)\b/i.test(a.definition.text) || d ? "drug" : "word" };
  else if (d?.definition?.text) v = { term: d.name!, meaning: short(d.definition.text), url: `https://www.cancer.gov/publications/dictionaries/cancer-drug/def/${encodeURIComponent(d.prettyUrlName ?? String(d.termId))}`, kind: "drug" };
  if (memo.size > 500) memo.clear(); memo.set(w, { at: Date.now(), v });
  return v;
}
