"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";

type Hit = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null };
type Reply = { hits: Hit[]; suggestion: string | null; kinds: Record<string, string>; error?: string };
const ask = async (body: object, signal?: AbortSignal): Promise<Reply> => {
  const r = await fetch("/api/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  return r.json();
};
const KEY = "search"; // passed between pages in this tab only, never in the web address
const IDEAS = ["Breast lump", "PSA test", "Weak urine flow", "Triple-negative", "Gleason score"];

export function QuickSearch() {
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), router = useRouter(), id = useId();
  const [q, setQ] = useState(""), [hits, setHits] = useState<Hit[]>([]), [kinds, setKinds] = useState<Record<string, string>>({}), [on, setOn] = useState(-1);
  useEffect(() => {
    if (q.trim().length < 2) { const t = setTimeout(() => setHits([]), 0); return () => clearTimeout(t); }
    const c = new AbortController();
    const t = setTimeout(() => ask({ q, quick: true }, c.signal).then((r) => { setHits(r.hits ?? []); setKinds(r.kinds ?? {}); setOn(-1); }, () => {}), 160);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  const show = () => { dialog.current?.showModal(); input.current?.focus(); }, hide = () => dialog.current?.close();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); show(); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  const go = (url: string) => { hide(); router.push(url); };
  const all = () => { sessionStorage.setItem(KEY, q); dispatchEvent(new Event("search:run")); go("/search"); };
  return (
    <>
      <button type="button" onClick={show} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist" aria-label="Search"><MagnifyingGlass className="size-6" aria-hidden /></button>
      <dialog ref={dialog} aria-label="Search" onClick={(e) => e.target === dialog.current && hide()} className="mx-auto mt-0 w-full max-w-2xl bg-transparent p-0 backdrop:bg-ink/50 sm:mt-24">
        <div className="min-h-dvh bg-paper p-4 sm:min-h-0 sm:rounded-box sm:p-5">
          <form onSubmit={(e) => { e.preventDefault(); if (on >= 0 && hits[on]) go(hits[on].url); else if (q.trim()) all(); }} className="flex items-center gap-2">
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} type="search" autoComplete="off" placeholder="Symptom, test or treatment" className="input" role="combobox" aria-label="Search" aria-expanded={hits.length > 0} aria-controls={id} aria-activedescendant={on >= 0 ? `${id}-${on}` : undefined}
              onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOn((n) => Math.max(-1, Math.min(hits.length - 1, n + (e.key === "ArrowDown" ? 1 : -1)))); } }} />
            <button type="button" onClick={hide} aria-label="Close search" className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-mist"><X className="size-6" aria-hidden /></button>
          </form>
          <ul id={id} role="listbox" aria-label="Suggestions" className="mt-3">
            {hits.map((h, i) => <li key={h.id} id={`${id}-${i}`} role="option" aria-selected={i === on} onClick={() => go(h.url)} onMouseEnter={() => setOn(i)} className={`cursor-pointer rounded-ctl px-4 py-3 ${i === on ? "bg-mist" : ""}`}><span className="block font-semibold">{h.title}</span><span className="block text-[15px] text-soft">{kinds[h.kind]}</span></li>)}
          </ul>
          {!hits.length && <div className="px-4 py-3"><p className="text-[15px] text-soft">{q.trim().length > 1 ? "No quick match. Press Enter to search everything." : "Try one of these"}</p>{q.trim().length < 2 && <div className="mt-3 flex flex-wrap gap-2">{IDEAS.map((t) => <button key={t} type="button" onClick={() => setQ(t)} className="min-h-11 cursor-pointer rounded-full bg-mist px-4 text-[15px] font-semibold hover:bg-line">{t}</button>)}</div>}</div>}
          {hits.length > 0 && <button type="button" onClick={all} className="btn btn-line btn-sm mt-3 w-full">See all results</button>}
        </div>
      </dialog>
    </>
  );
}

export function FullSearch({ specialties }: { specialties: { slug: string; name: string }[] }) {
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [specialty, setSpecialty] = useState(""), [r, setR] = useState<Reply | null>(null), [asked, setAsked] = useState(""), [busy, setBusy] = useState(false);
  const run = async (text = q, k = kind, s = specialty) => {
    if (!text.trim()) return;
    setBusy(true); setQ(text); setAsked(text); sessionStorage.setItem(KEY, text);
    try { setR(await ask({ q: text, kind: k, specialty: s })); } catch { setR({ hits: [], suggestion: null, kinds: {}, error: "Search is not available right now. Please try again." }); }
    setBusy(false);
  };
  useEffect(() => {
    const go = () => { const t = sessionStorage.getItem(KEY); if (t) run(t, "", ""); };
    go(); addEventListener("search:run", go); return () => removeEventListener("search:run", go);
  }, []); // eslint-disable-line
  const chip = (now: boolean) => `min-h-11 cursor-pointer rounded-full px-4 text-[15px] font-semibold ${now ? "bg-deep text-white" : "bg-mist hover:bg-line"}`;
  return (
    <div className="max-w-3xl">
      <form role="search" onSubmit={(e) => { e.preventDefault(); run(); }} className="flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="q">Search</label><input id="q" type="search" value={q} maxLength={200} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Ask a question or type a word" autoComplete="off" /><button className="btn btn-main" disabled={busy}>Search</button></form>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter results">
        {[["", "Everything"], ["topic", "Health information"], ["term", "Medical words"], ["faq", "Questions"]].map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => { setKind(k); run(q, k, specialty); }}>{t}</button>)}
        {specialties.map((s) => <button key={s.slug} type="button" aria-pressed={specialty === s.slug} className={chip(specialty === s.slug)} onClick={() => { const n = specialty === s.slug ? "" : s.slug; setSpecialty(n); run(q, kind, n); }}>{s.name}</button>)}
      </div>
      <div aria-live="polite" className="mt-8">
        {r?.error && <p className="text-alert">{r.error}</p>}
        {r && !r.error && r.suggestion && <p className="mb-4">Did you mean <button type="button" className="link min-h-8 cursor-pointer" onClick={() => run(r.suggestion!)}>{r.suggestion}</button>?</p>}
        {r && !r.error && !r.hits.length && <div className="rounded-box bg-mist p-6"><h2 className="text-xl">Nothing found for “{asked}”</h2><p className="mt-2">Try fewer or simpler words, or remove a filter. If you are worried about a symptom, see a health worker.</p></div>}
        {r && r.hits.length > 0 && <ul className="border-b border-line">{r.hits.map((h) => <li key={h.id}><Link href={h.url} className="row group"><span><span className="block text-lg font-semibold group-hover:underline">{h.title}</span><span className="block text-soft">{h.summary}</span><span className="mt-1 block text-[14px] text-soft">{r.kinds[h.kind]}{h.specialty && `, ${specialties.find((s) => s.slug === h.specialty)?.name.toLowerCase()}`}</span></span></Link></li>)}</ul>}
      </div>
    </div>
  );
}
