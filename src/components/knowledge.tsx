"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import { SystemIcon } from "./icons";

type Item = { slug: string; title: string; system: string; summary: string; aliases: string[] };
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, "");

/** Browse every cancer type. Filtering happens in the browser on the list already on the page. */
export function BrowseCancers({ items, systems }: { items: Item[]; systems: string[] }) {
  const [sys, setSys] = useState(""), [q, setQ] = useState("");
  const shown = useMemo(() => {
    const n = norm(q.trim());
    return items.filter((i) => (!sys || i.system === sys) && (!n || norm([i.title, ...i.aliases].join(" ")).includes(n)));
  }, [items, sys, q]);
  const chip = (on: boolean) => `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition-colors ${on ? "bg-deep text-white" : "bg-mist hover:bg-line"}`;
  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative block w-full lg:max-w-sm">
          <span className="sr-only">Filter cancer types</span>
          <MagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-soft" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" className="input pl-12" placeholder="Filter, for example liver or HCC" autoComplete="off" />
        </label>
        <p className="text-[15px] text-soft" aria-live="polite">{shown.length} of {items.length} shown</p>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Body system">
        <button type="button" aria-pressed={!sys} className={chip(!sys)} onClick={() => setSys("")}>All</button>
        {systems.map((s) => <button key={s} type="button" aria-pressed={sys === s} className={chip(sys === s)} onClick={() => setSys(sys === s ? "" : s)}><SystemIcon system={s} className="size-[18px]" />{s}</button>)}
      </div>
      {shown.length ? (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            <li key={i.slug}>
              <Link href={`/knowledge/${i.slug}`} className="group flex h-full flex-col rounded-box border-[1.5px] border-line bg-paper p-6 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-[0_10px_30px_-18px_rgba(10,13,20,.45)]">
                <span className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[.08em] text-soft"><SystemIcon system={i.system} className="size-4 text-brand" />{i.system}</span>
                <span className="mt-3 font-head text-[1.3rem] font-semibold leading-tight tracking-tight">{i.title}</span>
                <span className="mt-2 flex-1 text-[15px] text-soft">{i.summary}</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand">Read the entry <ArrowRight className="arrow size-4" aria-hidden /></span>
              </Link>
            </li>))}
        </ul>
      ) : <p className="mt-10 rounded-box bg-mist p-6">No cancer type matches “{q}”. Try another word, or use the full search.</p>}
    </div>
  );
}

/** A to Z dictionary with a live filter and category chips. */
export function Dictionary({ terms, categories }: { terms: { slug: string; term: string; meaning: string; category: string }[]; categories: string[] }) {
  const [cat, setCat] = useState(""), [q, setQ] = useState("");
  const shown = useMemo(() => { const n = norm(q.trim()); return terms.filter((t) => (!cat || t.category === cat) && (!n || norm(t.term + " " + t.meaning).includes(n))); }, [terms, cat, q]);
  const groups = useMemo(() => { const m = new Map<string, typeof shown>(); for (const t of shown) { const l = /[a-z]/i.test(t.term[0]) ? t.term[0].toUpperCase() : "#"; m.set(l, [...(m.get(l) ?? []), t]); } return [...m.entries()]; }, [shown]);
  const chip = (on: boolean) => `min-h-11 cursor-pointer rounded-full px-4 text-[15px] font-semibold ${on ? "bg-deep text-white" : "bg-mist hover:bg-line"}`;
  return (
    <div>
      <label className="relative block max-w-xl"><span className="sr-only">Filter words</span><MagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-soft" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} type="search" className="input pl-12" placeholder="Find a word, for example biopsy" autoComplete="off" /></label>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Category"><button type="button" aria-pressed={!cat} className={chip(!cat)} onClick={() => setCat("")}>All words</button>{categories.map((c) => <button key={c} type="button" aria-pressed={cat === c} className={chip(cat === c)} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}</div>
      <nav aria-label="Letters" className="sticky top-[72px] z-10 -mx-5 mt-8 overflow-x-auto bg-paper/95 px-5 py-2 backdrop-blur"><ul className="flex gap-1">{groups.map(([l]) => <li key={l}><a href={`#letter-${l}`} className="grid size-10 place-items-center rounded-full font-semibold hover:bg-mist">{l}</a></li>)}</ul></nav>
      <p className="sr-only" aria-live="polite">{shown.length} words shown</p>
      {groups.length ? groups.map(([l, ts]) => (
        <section key={l} id={`letter-${l}`} className="scroll-mt-36 border-t border-line pt-6 mt-8">
          <h2 className="font-head text-3xl text-brand">{l}</h2>
          <dl className="mt-4 grid gap-x-12 md:grid-cols-2">{ts.map((t) => <div key={t.slug} className="border-t border-line py-4 first:border-0 md:[&:nth-child(2)]:border-0"><dt><Link href={`/dictionary/${t.slug}`} className="link font-semibold">{t.term}</Link><span className="ml-2 text-[13px] text-soft">{t.category}</span></dt><dd className="mt-1 text-soft">{t.meaning}</dd></div>)}</dl>
        </section>)) : <p className="mt-10 rounded-box bg-mist p-6">No word matches “{q}”.</p>}
    </div>
  );
}
