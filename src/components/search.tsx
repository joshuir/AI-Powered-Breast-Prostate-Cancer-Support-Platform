"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ResearchLink } from "./research";
import { ArrowRight, ArrowSquareOut, BookOpen, MagnifyingGlass, X } from "@phosphor-icons/react";

type Hit = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null };
type Done = { text: string; url: string; kind: string };
type Reply = { hits: Hit[]; suggestion: string | null; kinds: Record<string, string>; complete?: Done[]; intent?: string | null; error?: string };
const ask = async (body: object, signal?: AbortSignal): Promise<Reply> => {
  const r = await fetch("/api/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  return r.json();
};
const KEY = "search"; // passed between pages in this tab only, never in the web address
const IDEAS = ["Liver cancer symptoms", "What is a biopsy", "HPV vaccine", "Blood in urine", "How is leukaemia treated"];
const external = (u: string) => /^https?:/.test(u);
const runAll = (router: ReturnType<typeof useRouter>, q: string) => { sessionStorage.setItem(KEY, q); dispatchEvent(new Event("search:run")); router.push("/search"); };

/** Suggestions while typing: completions first, then the best matching pages. */
function useSuggest(q: string) {
  const [hits, setHits] = useState<Hit[]>([]), [done, setDone] = useState<Done[]>([]), [kinds, setKinds] = useState<Record<string, string>>({});
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setDone([]); return; }
    const c = new AbortController();
    const t = setTimeout(() => ask({ q, quick: true }, c.signal).then((r) => { setHits(r.hits ?? []); setDone((r.complete ?? []).filter((d) => !(r.hits ?? []).some((h) => h.url === d.url)).slice(0, 3)); setKinds(r.kinds ?? {}); }, () => {}), 140);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  return { options: [...done.map((d) => ({ id: `c:${d.url}`, title: d.text, url: d.url, label: "Suggested" })), ...hits.map((h) => ({ id: h.id, title: h.title, url: h.url, label: kinds[h.kind] ?? "" }))], hits };
}

export function QuickSearch() {
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), router = useRouter(), id = "quick-search-list";
  const [q, setQ] = useState(""), [on, setOn] = useState(-1), { options } = useSuggest(q);
  useEffect(() => setOn(-1), [options.length]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); show(); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  const show = () => { dialog.current?.showModal(); input.current?.focus(); }, hide = () => dialog.current?.close();
  const go = (url: string) => { hide(); if (external(url)) window.open(url, "_blank", "noopener"); else router.push(url); };
  const all = () => { hide(); runAll(router, q); };
  return (
    <>
      <button type="button" onClick={show} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist" aria-label="Search"><MagnifyingGlass className="size-6" aria-hidden /></button>
      <dialog ref={dialog} aria-label="Search" onClick={(e) => e.target === dialog.current && hide()} className="mx-auto mt-0 w-full max-w-2xl bg-transparent p-0 backdrop:bg-ink/50 sm:mt-24">
        <div className="min-h-dvh bg-paper p-4 sm:min-h-0 sm:rounded-box sm:p-5">
          <form onSubmit={(e) => { e.preventDefault(); if (on >= 0 && options[on]) go(options[on].url); else if (q.trim()) all(); }} className="flex items-center gap-2">
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} type="search" autoComplete="off" placeholder="Cancer type, symptom, test or word" className="input" role="combobox" aria-label="Search" aria-expanded={options.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={on >= 0 ? `${id}-${on}` : undefined}
              onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOn((n) => Math.max(-1, Math.min(options.length - 1, n + (e.key === "ArrowDown" ? 1 : -1)))); } }} />
            <button type="button" onClick={hide} aria-label="Close search" className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-mist"><X className="size-6" aria-hidden /></button>
          </form>
          <ul id={id} role="listbox" aria-label="Suggestions" className="mt-3">
            {options.map((h, i) => <li key={h.id} id={`${id}-${i}`} role="option" aria-selected={i === on} onClick={() => go(h.url)} onMouseEnter={() => setOn(i)} className={`cursor-pointer rounded-ctl px-4 py-3 ${i === on ? "bg-mist" : ""}`}><span className="block font-semibold">{h.title}</span><span className="block text-[15px] text-soft">{h.label}</span></li>)}
          </ul>
          {!options.length && <div className="px-4 py-3"><p className="text-[15px] text-soft">{q.trim().length > 1 ? "No quick match. Press Enter to search everything." : "Try one of these"}</p>{q.trim().length < 2 && <div className="mt-3 flex flex-wrap gap-2">{IDEAS.map((t) => <button key={t} type="button" onClick={() => setQ(t)} className="min-h-11 cursor-pointer rounded-full bg-mist px-4 text-[15px] font-semibold hover:bg-line">{t}</button>)}</div>}</div>}
          {options.length > 0 && <button type="button" onClick={all} className="btn btn-line btn-sm mt-3 w-full">See all results</button>}
        </div>
      </dialog>
    </>
  );
}

/** A large search box with suggestions, used in the hero and the Knowledge Centre. Enter opens full results. */
export function SearchBox({ dark, placeholder = "Search cancers, symptoms, tests or words" }: { dark?: boolean; placeholder?: string }) {
  const router = useRouter(), id = useId(), [q, setQ] = useState(""), [on, setOn] = useState(-1), [open, setOpen] = useState(false), { options } = useSuggest(q);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOn(-1), [options.length]);
  useEffect(() => { const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("pointerdown", out); return () => removeEventListener("pointerdown", out); }, []);
  const show = open && options.length > 0;
  return (
    <div ref={box} className="relative">
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (on >= 0 && options[on]) router.push(options[on].url); else if (q.trim()) runAll(router, q); }} className={`flex items-center gap-2 rounded-[18px] p-2 pl-5 ${dark ? "bg-white/10 ring-1 ring-white/25 backdrop-blur focus-within:ring-2 focus-within:ring-sky" : "bg-paper ring-[1.5px] ring-line focus-within:ring-2 focus-within:ring-brand"}`}>
        <MagnifyingGlass className={`size-6 shrink-0 ${dark ? "text-sky" : "text-soft"}`} aria-hidden />
        <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} type="search" maxLength={200} autoComplete="off" placeholder={placeholder} aria-label="Search cancer information"
          role="combobox" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={on >= 0 ? `${id}-${on}` : undefined}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); setOn((n) => Math.max(-1, Math.min(options.length - 1, n + (e.key === "ArrowDown" ? 1 : -1)))); } }}
          className={`min-h-12 w-full min-w-0 bg-transparent text-[17px] outline-none ${dark ? "text-white placeholder:text-white/55" : "placeholder:text-soft"}`} />
        <button className={`btn shrink-0 ${dark ? "bg-white text-ink hover:bg-sky" : "btn-main"}`}>Search</button>
      </form>
      {show && <ul id={id} role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-full z-20 mt-2 max-h-[60vh] overflow-auto rounded-box bg-paper p-2 text-ink shadow-[0_20px_50px_-20px_rgba(10,13,20,.5)] ring-1 ring-line">
        {options.map((h, i) => <li key={h.id} id={`${id}-${i}`} role="option" aria-selected={i === on} onMouseEnter={() => setOn(i)} onClick={() => router.push(h.url)} className={`cursor-pointer rounded-ctl px-4 py-2.5 ${i === on ? "bg-mist" : ""}`}><span className="block font-semibold">{h.title}</span><span className="block text-[14px] text-soft">{h.label}</span></li>)}
      </ul>}
    </div>
  );
}

type Paper = { id: string; title: string; authors: string; journal: string; year: string; url: string; open: boolean; review: boolean; cited: number };
/** Published papers for the same words. Loaded only when asked for, because it uses an outside database. */
function Papers({ q }: { q: string }) {
  const [sort, setSort] = useState<"best" | "new">("best"), [r, setR] = useState<{ papers?: Paper[]; error?: string } | null>(null), [busy, setBusy] = useState(false);
  const run = async (s = sort) => {
    setBusy(true); setSort(s);
    try { const a = await fetch("/api/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, sort: s }) }); setR(await a.json()); } catch { setR({ error: "The research database is not answering right now. Use the links beside the results." }); }
    setBusy(false);
  };
  useEffect(() => { setR(null); setSort("best"); }, [q]);
  return (
    <section aria-labelledby="papers" className="mt-12"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="papers" className="text-2xl">Research papers</h2><p className="mt-1 max-w-[60ch] text-[15px] text-soft">Published studies on “{q}” from Europe PMC. They are written for professionals. One study is rarely the whole answer. <ResearchLink q={q.slice(0, 300)} className="link">Make a full research report</ResearchLink></p></div>
      {r?.papers?.length ? <label className="flex items-center gap-2 text-[15px]"><span className="font-semibold">Order</span><select value={sort} onChange={(e) => run(e.target.value as "best" | "new")} className="input !min-h-11 !w-auto py-0"><option value="best">Best match</option><option value="new">Newest</option></select></label> : <button type="button" onClick={() => run()} disabled={busy} className="btn btn-line">{busy ? "Looking" : "Show research papers"}</button>}</div>
      <div aria-live="polite">{r?.error && <p className="mt-4 text-alert">{r.error}</p>}{r?.papers && !r.papers.length && <p className="mt-4 rounded-ctl bg-mist px-4 py-3 text-soft">No papers found. Try fewer words.</p>}
        {r?.papers && r.papers.length > 0 && <ul className={`mt-4 border-b border-line ${busy ? "opacity-50" : ""}`}>{r.papers.map((p) => <li key={p.id} className="border-t border-line py-4"><a href={p.url} target="_blank" rel="noopener noreferrer" className="link text-lg">{p.title}<span className="sr-only"> (opens in a new tab)</span></a><p className="mt-1 text-[15px] text-soft">{[p.authors, p.journal, p.year].filter(Boolean).join(". ")}</p><p className="mt-1.5 flex flex-wrap gap-1.5">{p.review && <span className="tag bg-sky text-ink">Review of studies</span>}{p.open && <span className="tag bg-mist text-ink">Free to read</span>}{p.cited > 0 && <span className="tag bg-mist text-soft">Cited {p.cited === 1 ? "once" : `${p.cited} times`}</span>}</p></li>)}</ul>}</div>
    </section>
  );
}

const FILTERS: [string, string][] = [["", "Everything"], ["cancer", "Cancer types"], ["section", "Symptoms, causes, treatment"], ["term", "Medical words"], ["topic", "Breast and prostate guides"], ["faq", "Questions"], ["source", "Trusted sources"]];

export function FullSearch({ specialties, systems }: { specialties: { slug: string; name: string }[]; systems: string[] }) {
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [system, setSystem] = useState(""), [r, setR] = useState<Reply | null>(null), [asked, setAsked] = useState(""), [busy, setBusy] = useState(false);
  const run = async (text = q, k = kind, sys = system) => {
    if (!text.trim()) return;
    setBusy(true); setQ(text); setAsked(text); sessionStorage.setItem(KEY, text);
    try { setR(await ask({ q: text, kind: k, system: sys })); } catch { setR({ hits: [], suggestion: null, kinds: {}, error: "Search is not available right now. Please try again." }); }
    setBusy(false);
  };
  useEffect(() => {
    const go = () => { const t = sessionStorage.getItem(KEY); if (t) run(t, "", ""); };
    go(); addEventListener("search:run", go); return () => removeEventListener("search:run", go);
  }, []); // eslint-disable-line
  const chip = (now: boolean) => `min-h-11 cursor-pointer rounded-full px-4 text-[15px] font-semibold ${now ? "bg-deep text-white" : "bg-mist hover:bg-line"}`;
  const [best, ...rest] = r?.hits ?? [];
  const showBest = best && ["term", "cancer", "explainer", "section"].includes(best.kind);
  const list = showBest ? rest : r?.hits ?? [];
  const enc = encodeURIComponent(asked);
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
      <div className="min-w-0">
        <form role="search" onSubmit={(e) => { e.preventDefault(); run(); }} className="flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="q">Search</label><input id="q" type="search" value={q} maxLength={200} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Ask a question or type a word, for example: is jaundice a sign of cancer" autoComplete="off" /><button className="btn btn-main" disabled={busy}>Search</button></form>
        <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Filter results">
          {FILTERS.map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => { setKind(k); run(q, k, system); }}>{t}</button>)}
          <label className="ml-auto flex items-center gap-2 text-[15px]"><span className="font-semibold">Body system</span><select value={system} onChange={(e) => { setSystem(e.target.value); run(q, kind, e.target.value); }} className="input !min-h-11 !w-auto py-0"><option value="">Any</option>{systems.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
        </div>
        <div aria-live="polite" className="mt-8">
          {r?.error && <p className="text-alert">{r.error}</p>}
          {r && !r.error && r.suggestion && <p className="mb-4">Did you mean <button type="button" className="link min-h-8 cursor-pointer" onClick={() => run(r.suggestion!)}>{r.suggestion}</button>?</p>}
          {r && !r.error && !r.hits.length && <div className="rounded-box bg-mist p-6"><h2 className="text-xl">Nothing found for “{asked}”</h2><p className="mt-2">Try fewer or simpler words, or remove a filter. If you are worried about a symptom, use the <Link className="link" href="/assessment">symptom check</Link> or see a health worker.</p></div>}
          {r && r.hits.length > 0 && <p className="mb-4 text-[15px] text-soft">{r.hits.length} results{r.intent ? `, focused on ${r.intent}` : ""}</p>}
          {showBest && <Link href={best.url} className="group mb-6 block rounded-box border-[1.5px] border-brand/30 bg-mist p-6 hover:border-brand"><span className="tag bg-paper text-brand">Best match · {r!.kinds[best.kind]}</span><span className="mt-3 block font-head text-2xl font-semibold">{best.title}</span><span className="mt-2 block text-lg">{best.summary}</span><span className="mt-4 inline-flex items-center gap-1.5 font-semibold text-brand">Read more <ArrowRight className="arrow size-4" aria-hidden /></span></Link>}
          {list.length > 0 && <ul className="border-b border-line">{list.map((h) => { const ext = external(h.url); const inner = <span><span className="block text-lg font-semibold group-hover:underline">{h.title}{ext && <ArrowSquareOut className="ml-1 inline size-4" aria-hidden />}</span><span className="block text-soft">{h.summary}</span><span className="mt-1 block text-[14px] text-soft">{r!.kinds[h.kind]}{h.specialty && `, ${specialties.find((s) => s.slug === h.specialty)?.name.toLowerCase() ?? ""}`}</span></span>;
            return <li key={h.id}>{ext ? <a href={h.url} target="_blank" rel="noopener noreferrer" className="row group">{inner}<span className="sr-only"> (opens in a new tab)</span></a> : <Link href={h.url} className="row group">{inner}</Link>}</li>; })}</ul>}
        </div>
        {asked && !r?.error && <Papers q={asked} />}
      </div>
      <aside className="space-y-6">
        <div className="rounded-box bg-deep p-6 text-white"><BookOpen weight="duotone" className="size-7 text-sky" aria-hidden /><h2 className="mt-3 text-lg">More research and trials</h2>
          {asked ? <><p className="mt-2 text-[15px] text-white/80">Look for “{asked}” in trusted research databases. These open on other websites and send them your search words.</p>
            <ul className="mt-4 space-y-2">{[["PubMed", `https://pubmed.ncbi.nlm.nih.gov/?term=${enc}+cancer`], ["Europe PMC", `https://europepmc.org/search?query=${enc}%20cancer`], ["Cochrane Library", `https://www.cochranelibrary.com/search?text=${enc}`], ["ClinicalTrials.gov", `https://clinicaltrials.gov/search?cond=${enc}`]].map(([t, u]) => <li key={t}><a href={u} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-sky underline underline-offset-4">{t}<ArrowSquareOut className="size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></>
            : <p className="mt-2 text-[15px] text-white/80">After you search, links to PubMed, Europe PMC, Cochrane and ClinicalTrials.gov appear here.</p>}
        </div>
        <div className="rounded-box bg-mist p-6"><h2 className="text-lg">Browse instead</h2><ul className="mt-3 space-y-1"><li><Link className="link" href="/knowledge">All cancer types</Link></li><li><Link className="link" href="/dictionary">Cancer dictionary A to Z</Link></li><li><Link className="link" href="/resources">Sources we use</Link></li></ul></div>
      </aside>
    </div>
  );
}
