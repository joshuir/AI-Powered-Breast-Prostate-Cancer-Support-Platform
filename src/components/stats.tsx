"use client";
import Link from "next/link";
import { useState } from "react";
import { ALL, deathsPer100, num, PLACES, rankIn, SITES, siteOf, STATS, type Place } from "@/content/stats";

const KEYS = Object.keys(PLACES) as Place[], pill = (on: boolean) => `min-h-11 cursor-pointer rounded-full px-4 text-[15px] font-semibold ${on ? "bg-deep text-white" : "bg-mist hover:bg-line"}`;
export const StatNote = () => <p className="mt-4 max-w-[70ch] text-[15px] text-soft">Source: {STATS.by}, {STATS.release}. These are estimates, and small numbers are uncertain. “Deaths for every 100 cases” compares deaths and new cases in the same year. It is a rough guide to differences between places, not a survival rate, and it says nothing about one person.</p>;
/** One cancer in three places. */
export function CancerStats({ slug }: { slug: string }) {
  const s = siteOf(slug); if (!s) return null;
  return <div><div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={`Statistics for ${s.name.toLowerCase()} cancer`}><table className="data"><caption className="sr-only">{s.name}, {STATS.year}</caption><thead><tr><th scope="col">Place</th><th scope="col">New cases</th><th scope="col">Deaths</th><th scope="col">Alive within 5 years of diagnosis</th><th scope="col">Deaths for every 100 cases</th><th scope="col">Rank by new cases</th></tr></thead><tbody>{KEYS.map((p) => <tr key={p}><th scope="row" className="!border-line !text-[15px] !text-ink">{PLACES[p]}</th><td className="tabular-nums">{num(s[p][0])}</td><td className="tabular-nums">{num(s[p][1])}</td><td className="tabular-nums">{num(s[p][2])}</td><td className="tabular-nums">{deathsPer100(s[p])}</td><td className="tabular-nums">{rankIn(s, p)}</td></tr>)}</tbody></table></div><StatNote /></div>;
}
/** All types, for one place, as bars with their numbers. */
export function AllStats({ top }: { top?: number }) {
  const [p, setP] = useState<Place>("ghana"), [k, setK] = useState<0 | 1>(0), [all, setAll] = useState(false);
  const rows = [...SITES].sort((a, b) => b[p][k] - a[p][k]), max = rows[0][p][k], shown = all ? rows : rows.slice(0, top ?? 12);
  return (
    <div>
      <div className="flex flex-wrap gap-x-8 gap-y-3"><div role="group" aria-label="Place" className="flex flex-wrap gap-2">{KEYS.map((x) => <button key={x} type="button" aria-pressed={x === p} className={pill(x === p)} onClick={() => setP(x)}>{PLACES[x]}</button>)}</div><div role="group" aria-label="Measure" className="flex flex-wrap gap-2">{(["New cases", "Deaths"] as const).map((t, i) => <button key={t} type="button" aria-pressed={k === i} className={pill(k === i)} onClick={() => setK(i as 0 | 1)}>{t}</button>)}</div></div>
      <dl className="mt-6 grid gap-3 sm:grid-cols-3" aria-live="polite">{[["New cases", num(ALL[p][0])], ["Deaths", num(ALL[p][1])], ["Deaths for every 100 cases", String(deathsPer100(ALL[p]))]].map(([t, v]) => <div key={t} className="rounded-box bg-mist p-5"><dt className="text-[15px] text-soft">{t}</dt><dd className="mt-1 font-head text-[1.7rem] font-semibold leading-tight">{v}</dd></div>)}</dl>
      <h3 className="mt-8 text-lg">{["New cases", "Deaths"][k]} by type, {PLACES[p]}, {STATS.year}</h3>
      <ol className="mt-3 space-y-1">{shown.map((s) => <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-1 sm:grid-cols-[180px_minmax(0,1fr)_90px]"><span className="text-[15px] font-semibold">{s.slug ? <Link href={`/knowledge/${s.slug}`} className="hover:underline">{s.name}</Link> : s.name}</span><span aria-hidden className="order-3 col-span-2 mt-1 block h-3.5 sm:order-none sm:col-span-1 sm:mt-0"><span className="block h-full rounded-r-[4px] bg-brand" style={{ width: `${Math.max(0.6, (s[p][k] / max) * 100)}%` }} /></span><span className="text-right text-[15px] tabular-nums">{num(s[p][k])}</span></li>)}</ol>
      <button type="button" className="btn btn-line btn-sm mt-4" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length} types`}</button><StatNote />
    </div>
  );
}
