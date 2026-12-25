"use client";
import { useMemo, useRef, useState } from "react";
import { ArrowSquareOut, Crosshair, FirstAid, Hospital, MagnifyingGlass, MapPin, NavigationArrow, Phone, Stethoscope, SpinnerGap } from "@phosphor-icons/react";
import type { Centre } from "@/content/centres";
import type { Facility, Place } from "@/server/places";

type Here = { lat: number; lng: number; label: string };
const FILTERS = [["all", "All"], ["cancer", "Cancer care"], ["emergency", "Emergency"], ["hospital", "Hospitals"], ["public", "Public"], ["private", "Private"]] as const;
type Filter = (typeof FILTERS)[number][0];
const dist = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => { const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 6371 * 2 * Math.asin(Math.sqrt(h)); };
const directions = (to: { lat: number; lng: number; name: string }, from?: Here) => `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}${from ? `&origin=${from.lat},${from.lng}` : ""}&travelmode=driving`;
const kmText = (k: number) => (k < 1 ? `${Math.round(k * 1000)} m` : `${k.toFixed(k < 10 ? 1 : 0)} km`);
async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Something went wrong. Please try again.");
  return j as T;
}

/** Find hospitals near you: your device's location or a place you type. Nothing is saved. */
export function HospitalFinder({ centres }: { centres: Centre[] }) {
  const [here, setHere] = useState<Here>(), [list, setList] = useState<Facility[]>(), [busy, setBusy] = useState<"locate" | "search" | null>(null);
  const [error, setError] = useState(""), [q, setQ] = useState(""), [places, setPlaces] = useState<Place[]>(), [filter, setFilter] = useState<Filter>("all"), [focus, setFocus] = useState<Facility>();
  const status = useRef<HTMLParagraphElement>(null);

  const load = async (h: Here) => {
    setHere(h); setFocus(undefined); setPlaces(undefined); setError(""); setBusy("search");
    try { setList((await post<{ facilities: Facility[] }>("/api/places", { lat: h.lat, lng: h.lng, radius: 25 })).facilities); }
    catch (e) { setList(undefined); setError((e as Error).message); }
    finally { setBusy(null); status.current?.focus(); }
  };
  const locate = () => {
    setError("");
    if (!("geolocation" in navigator)) { setError("This device cannot share its location. Type a town or area instead."); return; }
    setBusy("locate");
    navigator.geolocation.getCurrentPosition(
      (p) => load({ lat: p.coords.latitude, lng: p.coords.longitude, label: "your location" }),
      (e) => { setBusy(null); setError(e.code === 1 ? "Location sharing is turned off for this site. Type a town or area instead, or allow location in your browser settings." : "We could not find your location. Type a town or area instead."); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };
  const search = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (q.trim().length < 2) { setError("Type a town, area or address in Ghana."); return; }
    setBusy("search");
    try { const p = (await post<{ places: Place[] }>("/api/geocode", { q })).places; if (!p.length) setError(`We could not find "${q}" in Ghana. Try a nearby town.`); else if (p.length === 1) await load(p[0]); else setPlaces(p); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy((b) => (b === "search" ? null : b)); }
  };
  const shown = useMemo(() => (list ?? []).filter((f) => filter === "all" || (filter === "cancer" ? f.cancer : filter === "emergency" ? f.emergency : filter === "hospital" ? f.kind === "Hospital" : filter === "public" ? f.ownership === "Public" : f.ownership === "Private")), [list, filter]);
  const ranked = useMemo(() => centres.map((c) => ({ ...c, km: here ? dist(here, c) : null })).sort((a, b) => (a.km ?? 0) - (b.km ?? 0)), [centres, here]);
  const map = focus ?? (here ? { ...here, name: "" } : undefined);
  const mapSrc = map ? `https://maps.google.com/maps?q=${focus ? encodeURIComponent(`${focus.name}@${focus.lat},${focus.lng}`) : `hospital`}&ll=${map.lat},${map.lng}&z=${focus ? 16 : 13}&output=embed` : "";

  return (
    <div className="space-y-8">
      <div className="grid gap-4 rounded-box bg-deep p-5 text-white sm:p-7 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-8">
        <div><p className="mb-2 font-semibold">Fastest</p><button type="button" onClick={locate} disabled={busy !== null} className="btn w-full bg-sky text-ink hover:bg-white disabled:opacity-60 lg:w-auto">{busy === "locate" ? <SpinnerGap className="size-5 animate-spin" aria-hidden /> : <Crosshair weight="bold" className="size-5" aria-hidden />}Use my location</button></div>
        <form onSubmit={search} role="search" className="min-w-0"><label htmlFor="where" className="mb-2 block font-semibold">Or type a town, area or address</label>
          <div className="flex gap-2"><input id="where" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="address-level2" placeholder="For example Tema, Kumasi or Ho" className="input min-w-0 flex-1 !border-white/20 !bg-white/10 !text-white placeholder:text-white/50" /><button disabled={busy !== null} className="btn shrink-0 bg-white text-ink disabled:opacity-60">{busy === "search" ? <SpinnerGap className="size-5 animate-spin" aria-hidden /> : <MagnifyingGlass weight="bold" className="size-5" aria-hidden />}<span className="max-sm:sr-only">Find places</span></button></div></form>
        <p className="text-[14px] text-white/70 lg:col-span-2">Your location is used once to find places near you. It is not saved. In an emergency call <a className="font-semibold text-white underline" href="tel:112">112</a> first.</p>
      </div>

      {error && <p role="alert" className="rounded-box bg-alert-tint p-4 font-semibold text-alert">{error}</p>}
      {places && <fieldset className="rounded-box bg-mist p-5"><legend className="sr-only">Which place did you mean?</legend><p className="mb-3 font-semibold">Which place did you mean?</p><ul className="space-y-2">{places.map((p) => <li key={`${p.lat},${p.lng}`}><button type="button" onClick={() => load(p)} className="flex min-h-11 w-full items-center gap-3 rounded-ctl bg-paper px-4 text-left hover:ring-1 hover:ring-deep"><MapPin className="size-5 shrink-0 text-brand" aria-hidden /><span className="line-clamp-2">{p.label}</span></button></li>)}</ul></fieldset>}

      <p ref={status} tabIndex={-1} aria-live="polite" className="font-semibold outline-none">{busy === "search" ? "Finding places…" : list ? `${list.length ? `${list.length} places within 25 km of ${here?.label}` : `No hospitals or clinics are mapped within 25 km of ${here?.label}`}.` : ""}</p>

      {list && <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          <div role="group" aria-label="Show" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">{FILTERS.map(([v, t]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 font-semibold ${filter === v ? "border-deep bg-deep text-white" : "border-line bg-paper"}`}>{t}</button>)}</div>
          {shown.length ? <ul className="space-y-3">{shown.map((f) => (
            <li key={f.id} className={`rounded-box bg-paper p-5 ring-1 ${focus?.id === f.id ? "ring-2 ring-deep" : "ring-line"}`}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-lg leading-snug">{f.name}</h3><p className="text-[15px] text-soft">{[f.kind, f.ownership, f.address].filter(Boolean).join(" · ")}</p></div><span className="shrink-0 font-head text-lg font-semibold tabular-nums">{kmText(f.km)}</span></div>
              {f.services.length > 0 && <p className="mt-3 flex flex-wrap gap-1.5">{f.services.map((s) => <span key={s} className={`tag ${s === "Emergency" ? "bg-alert-tint text-alert" : s === "Cancer care" ? "bg-deep text-white" : "bg-mist text-ink"}`}>{s}</span>)}</p>}
              <div className="mt-4 flex flex-wrap gap-2"><a href={directions(f, here)} target="_blank" rel="noopener noreferrer" className="btn btn-main btn-sm"><NavigationArrow weight="fill" className="size-4" aria-hidden />Directions<span className="sr-only"> to {f.name} (opens Google Maps)</span></a>
                {f.phone && <a href={`tel:${f.phone.split(/[;,]/)[0].replace(/[^\d+]/g, "")}`} className="btn btn-line btn-sm"><Phone className="size-4" aria-hidden />Call<span className="sr-only"> {f.name}</span></a>}
                <button type="button" onClick={() => setFocus(f)} className="btn btn-line btn-sm"><MapPin className="size-4" aria-hidden />Show on map</button>
                {f.website && /^https?:\/\//.test(f.website) && <a href={f.website} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">Website<ArrowSquareOut className="size-4" aria-hidden /></a>}</div>
            </li>))}</ul> : <p className="rounded-box bg-mist p-5">Nothing matches that filter nearby. Try “All”, or see the cancer centres below.</p>}
          <p className="mt-4 text-[13px] text-soft">Places from <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>. Details can be out of date: please call before you travel.</p>
        </div>
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">{mapSrc && <iframe key={mapSrc} title={focus ? `Map of ${focus.name}` : "Map of hospitals near you"} src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="aspect-[4/3] w-full rounded-box border-0 bg-mist lg:aspect-[4/5]" />}</div>
      </div>}

      <section aria-labelledby="centres-h" className="rounded-box bg-paper p-6 ring-1 ring-line sm:p-8">
        <h2 id="centres-h" className="flex items-center gap-2 text-2xl"><Stethoscope weight="duotone" className="size-7 text-brand" aria-hidden />Cancer treatment centres in Ghana</h2>
        <p className="mt-2 max-w-[65ch] text-soft">Ghana has three radiotherapy centres. Most people are referred by a doctor. Regional teaching hospitals can refer you on.{here ? " Distances are to the town and are approximate." : ""}</p>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">{ranked.map((c) => <li key={c.name} className="flex flex-col rounded-box bg-mist p-5">
          <div className="flex items-start justify-between gap-3"><h3 className="text-lg leading-snug">{c.name}</h3>{c.km !== null && <span className="shrink-0 font-semibold tabular-nums">about {kmText(c.km)}</span>}</div>
          <p className="text-[15px] text-soft">{c.town}, {c.region} · {c.kind}</p>
          <p className="mt-3 flex flex-wrap gap-1.5">{c.services.map((s) => <span key={s} className={`tag ${c.cancerCare ? "bg-deep text-white" : "bg-paper text-ink"}`}>{s}</span>)}</p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4"><a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${c.name}, ${c.town}, Ghana`)}${here ? `&origin=${here.lat},${here.lng}` : ""}`} target="_blank" rel="noopener noreferrer" className="btn btn-main btn-sm"><NavigationArrow weight="fill" className="size-4" aria-hidden />Directions</a>{c.website && <a href={c.website} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">Website<ArrowSquareOut className="size-4" aria-hidden /></a>}</div>
        </li>)}</ul>
      </section>

      <section className="grid gap-4 rounded-box bg-alert-tint p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8"><FirstAid weight="fill" className="size-10 text-alert" aria-hidden /><div><h2 className="text-xl text-alert">Emergency? Do not search, call.</h2><p className="mt-1">Call <a className="font-semibold underline" href="tel:112">112</a> for an ambulance, or go to the nearest hospital with an emergency department. <Hospital className="inline size-5" aria-hidden /></p></div></section>
    </div>
  );
}
