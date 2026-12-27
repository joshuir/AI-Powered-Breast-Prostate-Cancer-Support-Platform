import "server-only";

/** Published papers from Europe PMC, the open database run by EMBL-EBI. Only the search words are sent, never who asked. */
export type Paper = { id: string; title: string; authors: string; journal: string; year: string; url: string; open: boolean; review: boolean; cited: number };
const BASE = () => process.env.EUROPEPMC_URL ?? "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const memo = new Map<string, { at: number; papers: Paper[] }>();
export async function papers(q: string, sort: "best" | "new"): Promise<Paper[]> {
  const words = q.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\b(what|is|are|the|a|an|of|how|do|does|i|my|can|for|to|in|and|or|me|about|tell|why)\b/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!words) return [];
  const key = `${sort}|${words}`, old = memo.get(key); if (old && Date.now() - old.at < 3_600_000) return old.papers;
  const has = /cancer|tumou?r|carcinoma|leuk|lymphoma|melanoma|myeloma|sarcoma|oncolog/.test(words), query = `(TITLE_ABS:(${words.split(" ").join(" AND ")}))${has ? "" : " AND (TITLE_ABS:cancer)"} AND SRC:MED`;
  const u = new URL(BASE()); u.search = new URLSearchParams({ query, format: "json", pageSize: "8", resultType: "lite", synonym: "true", ...(sort === "new" ? { sort: "P_PDATE_D desc" } : {}) }).toString();
  const r = await fetch(u, { signal: AbortSignal.timeout(9000), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`Europe PMC replied ${r.status}`);
  type Row = { id: string; source: string; title?: string; authorString?: string; journalTitle?: string; pubYear?: string; isOpenAccess?: string; pubType?: string; citedByCount?: number };
  const j = (await r.json()) as { resultList?: { result?: Row[] } };
  const out = (j.resultList?.result ?? []).filter((p) => p.title && /^[\w.]+$/.test(p.id)).map((p) => ({ id: p.id, title: p.title!.replace(/<[^>]+>/g, "").replace(/\.$/, ""), authors: (p.authorString ?? "").replace(/\.$/, "").split(", ").slice(0, 3).join(", ") + ((p.authorString ?? "").replace(/\.$/, "").split(", ").length > 3 ? " and others" : ""), journal: p.journalTitle ?? "", year: p.pubYear ?? "", url: `https://europepmc.org/article/${p.source === "MED" ? "MED" : p.source}/${p.id}`, open: p.isOpenAccess === "Y", review: /review|meta-analysis|guideline/i.test(p.pubType ?? ""), cited: p.citedByCount ?? 0 }));
  if (memo.size > 200) memo.clear(); memo.set(key, { at: Date.now(), papers: out });
  return out;
}
