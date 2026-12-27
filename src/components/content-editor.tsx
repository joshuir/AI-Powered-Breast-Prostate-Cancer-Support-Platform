"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash } from "@phosphor-icons/react";
import { saveContent } from "@/app/cms-actions";
import type { CmsKind } from "@/server/cms";

export type Src = { id: string; key: string; label: string };
type B = { id?: string; h: string; p: string; list: string; urgent: boolean; cite: string[]; k: number };
type Val = Record<string, unknown>;
const lines = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean), S = (v: unknown) => (typeof v === "string" ? v : "");

function Row({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>{hint && <p id={`${id}-h`} className="mb-2 text-[15px] text-soft">{hint}</p>}{children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined })}{error && <p id={`${id}-e`} className="mt-1.5 font-semibold text-alert">{error}</p>}</div>;
}
/** Chosen sources as removable tags, and a searchable list to add more. */
function Cites({ value, all, onChange }: { value: string[]; all: Src[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState(""), id = useId(), hits = q.trim().length > 1 ? all.filter((s) => !value.includes(s.key) && s.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">Sources for this section</label>
      {value.length > 0 && <ul className="mb-2 flex flex-wrap gap-2">{value.map((k) => { const label = all.find((s) => s.key === k)?.label ?? k; return <li key={k}><button type="button" onClick={() => onChange(value.filter((x) => x !== k))} className="tag min-h-9 cursor-pointer bg-sky text-left text-ink hover:bg-line">{label}<span aria-hidden> ×</span><span className="sr-only"> (remove)</span></button></li>; })}</ul>}
      <input id={id} value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Type to find a source, for example WHO" autoComplete="off" />
      {hits.length > 0 && <ul className="mt-2 rounded-ctl border border-line bg-paper p-1">{hits.map((s) => <li key={s.key}><button type="button" onClick={() => { onChange([...value, s.key]); setQ(""); }} className="block min-h-11 w-full cursor-pointer rounded-lg px-3 text-left hover:bg-mist">{s.label}</button></li>)}</ul>}
      {q.trim().length > 1 && !hits.length && <p className="mt-2 text-[15px] text-soft">Nothing matches. Add it under Sources first.</p>}
    </div>
  );
}

export function ContentEditor({ kind, item, value, sources, centres, articles, systems, categories }: { kind: CmsKind; item: string | null; value: Val; sources: Src[]; centres: [string, string][]; articles: [string, string][]; systems: string[]; categories: string[] }) {
  const router = useRouter(), next = useRef(1000), head = useRef<HTMLParagraphElement>(null), dl = useId();
  const [v, setV] = useState<Val>(value), [bs, setBs] = useState<B[]>(() => ((value.body as Partial<B>[] | undefined) ?? [{}]).map((b, k) => ({ id: b.id, h: b.h ?? "", p: b.p ?? "", list: ((b.list as unknown as string[]) ?? []).join("\n"), urgent: b.urgent ?? false, cite: b.cite ?? [], k })));
  const [note, setNote] = useState(""), [errors, setErrors] = useState<Record<string, string>>({}), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", stop); return () => removeEventListener("beforeunload", stop); }, [dirty]);
  const set = (k: string, x: unknown) => { setV((o) => ({ ...o, [k]: x })); setDirty(true); }, edit = (k: number, p: Partial<B>) => { setBs((o) => o.map((b) => (b.k === k ? { ...b, ...p } : b))); setDirty(true); };
  const move = (i: number, d: number) => { setBs((o) => { const c = [...o]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; }); setDirty(true); };
  const text = (k: string, label: string, o: { hint?: string; rows?: number; type?: string; list?: string[]; max?: string } = {}) => (
    <Row label={label} hint={o.hint} error={errors[k]}>{(p) => o.rows ? <textarea {...p} rows={o.rows} className="input py-3" value={S(v[k])} onChange={(e) => set(k, e.target.value)} /> : <><input {...p} type={o.type ?? "text"} max={o.max} className="input" value={S(v[k])} list={o.list ? `${dl}-${k}` : undefined} onChange={(e) => set(k, e.target.value)} />{o.list && <datalist id={`${dl}-${k}`}>{o.list.map((x) => <option key={x} value={x} />)}</datalist>}</>}</Row>);
  const pick = (k: string, label: string, options: [string, string][], hint?: string, none = "Choose one") => <Row label={label} hint={hint} error={errors[k]}>{(p) => <select {...p} className="input" value={S(v[k])} onChange={(e) => set(k, e.target.value || null)}><option value="">{none}</option>{options.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>}</Row>;
  const many = (k: string, label: string, hint: string) => <Row label={label} hint={hint} error={errors[k]}>{(p) => <textarea {...p} rows={3} className="input py-3" value={Array.isArray(v[k]) ? (v[k] as string[]).join("\n") : S(v[k])} onChange={(e) => set(k, e.target.value)} />}</Row>;
  const arr = (k: string) => (Array.isArray(v[k]) ? (v[k] as string[]) : lines(S(v[k])));

  async function save() {
    setBusy(true); setMsg(null);
    const data: Val = { ...v };
    for (const k of ["aliases", "related"]) if (k in data) data[k] = arr(k);
    if (kind === "article") data.facts = (typeof v.facts === "string" ? lines(v.facts).map((l) => { const i = l.indexOf(":"); return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }) : v.facts) ?? [];
    if (kind === "article" || kind === "topic") data.body = bs.map((b) => ({ id: b.id, h: b.h, p: b.p, list: lines(b.list), urgent: b.urgent, cite: b.cite }));
    if (kind === "source") data.published = S(v.published) || null;
    if (kind === "term") data.article = S(v.article) || null;
    try {
      const r = await saveContent(kind, item, data, note);
      if (r.ok) { setErrors({}); setDirty(false); setNote(""); setMsg({ ok: true, text: "Saved. The website shows it now." }); if (!item) router.push(`/staff/content/${kind}/${encodeURIComponent(r.ref)}?created=1`); else router.refresh(); }
      else { setErrors(r.errors); setMsg({ ok: false, text: r.errors.body ?? r.message }); }
    } catch { setMsg({ ok: false, text: "This could not be saved. Check your connection and try again. Your words are still here." }); }
    setBusy(false); setTimeout(() => head.current?.focus(), 50);
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate className="space-y-6">
      <section aria-label="Details" className="space-y-5 rounded-box bg-paper p-6 sm:p-8">
        {kind === "article" && <>{text("title", "Title")}{pick("kind", "Type of page", [["cancer", "A type of cancer"], ["concept", "An explainer"]])}{text("system", "Body system or group", { hint: "Used for the filters in the Knowledge Centre.", list: systems })}{text("summary", "Summary", { rows: 3, hint: "One or two sentences. Shown in lists and search results." })}{many("aliases", "Other names", "One on each line. Search finds the page by these too.")}
          <Row label="Key facts" hint="One on each line, written as Label: fact" error={errors.facts}>{(p) => <textarea {...p} rows={4} className="input py-3" value={typeof v.facts === "string" ? v.facts : ((v.facts as [string, string][]) ?? []).map((f) => f.join(": ")).join("\n")} onChange={(e) => set("facts", e.target.value)} />}</Row></>}
        {kind === "topic" && <>{pick("specialtyId", "Centre", centres)}{text("title", "Title")}{pick("group", "Part of the journey", [["Understand", "Understand"], ["Find out", "Find out"], ["Treat and recover", "Treat and recover"]])}{text("summary", "Summary", { rows: 3, hint: "One or two sentences. Shown in lists and search results." })}</>}
        {kind === "term" && <>{text("term", "Word")}{text("meaning", "Meaning in plain words", { rows: 4 })}{text("category", "Group", { list: categories })}{many("aliases", "Other names", "One on each line. Search finds the word by these too.")}{pick("article", "Page it belongs to", articles, "Optional.", "None")}{pick("sourceId", "Source of the meaning", sources.map((s) => [s.id, s.label]))}</>}
        {kind === "faq" && <>{text("question", "Question")}{text("answer", "Answer", { rows: 5 })}</>}
        {kind === "source" && <>{text("title", "Title of the page or guideline")}{text("organisation", "Organisation", { hint: "For example World Health Organization." })}{text("url", "Address", { type: "url", hint: "Starts with https://" })}{text("published", "Date the publisher gives", { hint: "Optional. For example March 2024." })}{text("checkedOn", "Date you last read it", { type: "date", max: new Date().toISOString().slice(0, 10) })}</>}
      </section>
      {(kind === "article" || kind === "topic") && <section aria-labelledby="secs" className="space-y-4"><h2 id="secs" className="text-2xl">Sections</h2>
        <ol className="space-y-4">{bs.map((b, i) => <li key={b.k} className="space-y-4 rounded-box bg-paper p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2"><h3 className="min-w-0 truncate text-lg">{b.h || `Section ${i + 1}`}</h3><div className="flex shrink-0 gap-1">
            <button type="button" disabled={!i} onClick={() => move(i, -1)} aria-label={`Move ${b.h || `section ${i + 1}`} up`} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist disabled:opacity-30"><ArrowUp className="size-5" aria-hidden /></button>
            <button type="button" disabled={i === bs.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${b.h || `section ${i + 1}`} down`} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist disabled:opacity-30"><ArrowDown className="size-5" aria-hidden /></button>
            <button type="button" disabled={bs.length === 1} onClick={() => { setBs((o) => o.filter((x) => x.k !== b.k)); setDirty(true); }} aria-label={`Remove ${b.h || `section ${i + 1}`}`} className="grid size-11 cursor-pointer place-items-center rounded-full text-alert hover:bg-alert-tint disabled:opacity-30"><Trash className="size-5" aria-hidden /></button></div></div>
          <Row label="Heading">{(p) => <input {...p} className="input" value={b.h} onChange={(e) => edit(b.k, { h: e.target.value })} />}</Row>
          <Row label="Text">{(p) => <textarea {...p} rows={4} className="input py-3" value={b.p} onChange={(e) => edit(b.k, { p: e.target.value })} />}</Row>
          <Row label="List" hint="Optional. One point on each line.">{(p) => <textarea {...p} rows={4} className="input py-3" value={b.list} onChange={(e) => edit(b.k, { list: e.target.value })} />}</Row>
          <Cites value={b.cite} all={sources} onChange={(cite) => edit(b.k, { cite })} />
          <label className="flex cursor-pointer gap-3 py-1"><input type="checkbox" className="mt-1 size-5 accent-brand" checked={b.urgent} onChange={(e) => edit(b.k, { urgent: e.target.checked })} /><span>Show as an urgent warning</span></label>
        </li>)}</ol>
        <button type="button" onClick={() => { setBs((o) => [...o, { h: "", p: "", list: "", urgent: false, cite: [], k: next.current++ }]); setDirty(true); }} className="btn btn-line"><Plus className="size-5" aria-hidden />Add a section</button></section>}
      <section aria-label="Save" className="space-y-4 rounded-box bg-paper p-6 sm:p-8">
        {item && <Row label="What did you change?" hint="Optional. Shown in the history.">{(p) => <input {...p} className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />}</Row>}
        {(kind === "article" || kind === "topic") && <p className="text-[15px] text-soft">Saving asks for a new clinical review. Until then the page says it is waiting for one.</p>}
        <p ref={head} tabIndex={-1} role={msg?.ok ? "status" : "alert"} className={`outline-none ${msg ? `rounded-ctl px-4 py-3 ${msg.ok ? "bg-mist text-brand" : "bg-alert-tint text-alert"}` : "sr-only"}`}>{msg?.text}</p>
        <button className="btn btn-main" disabled={busy}>{busy ? "Saving" : item ? "Save changes" : "Publish"}</button>
      </section>
    </form>
  );
}
