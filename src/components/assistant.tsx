"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowSquareOut, Check, ChatCircleDots, ClipboardText, Copy, FirstAid, Flask, Robot, X } from "@phosphor-icons/react";
import { askAssistant, askStudies } from "@/app/assistant-actions";
import type { Reply, Source } from "@/server/assistant";
import { ResearchLink } from "./research";
import { StudyItem } from "./studies";

type Turn = { q: string; r?: Reply; error?: string };
const IDEAS = ["What are the signs of cervical cancer?", "How common is breast cancer in Ghana?", "Difference between a CT and an MRI scan", "What does research say about exercise and cancer?", "What new treatments are being studied?"];
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
/** The answer as plain text, with its sources, so it can be taken to an appointment. */
function asText(q: string, r: Reply) {
  const src = (l: Source[]) => l.map((s, i) => `${i + 1}. ${s.by}. ${s.title}.${/^https?:/.test(s.url) ? ` ${s.url}` : ""}`).join("\n");
  return [`Question: ${q}`, r.text, r.points?.map((p) => `- ${p}`).join("\n"), r.figures?.rows.map((x) => `${x[0]}: ${x[1]} new cases, ${x[2]} deaths`).join("\n"), r.words?.map((w) => `${w.term}: ${w.meaning}`).join("\n"), r.more?.map((m) => [m.title, m.text, m.points?.map((p) => `- ${p}`).join("\n")].filter(Boolean).join("\n")).join("\n\n"), r.studies?.items.map((s) => `${s.title}. ${s.journal}, ${s.year}. ${s.says} ${s.url}`).join("\n\n"), r.sources.length ? `Sources\n${src(r.sources)}` : "", NOTE].filter(Boolean).join("\n\n");
}
const Refs = ({ l }: { l: Source[] }) => l.length ? <p className="mt-2 text-[14px] leading-snug text-soft"><span className="font-semibold">{l.length > 1 ? "Sources: " : "Source: "}</span>{l.map((s, i) => <span key={s.url}>{i > 0 && "; "}{/^https?:/.test(s.url) ? <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.by}: {s.title}<span className="sr-only"> (opens in a new tab)</span></a> : `${s.by}: ${s.title}`}{s.read && ` (read ${day(s.read)})`}</span>)}</p> : null;
const NOTE = "AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice.";

function Answer({ r, q, patient, last, latest, busy, onLeave, onAsk }: { r: Reply; q: string; patient: boolean; last: string; latest: boolean; busy: boolean; onLeave?: () => void; onAsk: (q: string) => void }) {
  const router = useRouter(), urgent = r.kind === "urgent", [st, setSt] = useState(r.studies), [load, setLoad] = useState(false), [err, setErr] = useState(""), [copied, setCopied] = useState(false);
  const from = r.ai ? "Written by AI from our pages" : r.more && !r.sources.length ? "From our pages and dictionary" : r.figures || r.sources.some((s) => /Agency for Research/i.test(s.by)) && /estimated|totals for each/i.test(r.text) ? "Official statistics" : r.sources.some((s) => /webapis|cancer\.gov\/publications\/dictionaries/.test(s.url)) ? "From the US National Cancer Institute" : !r.sources.length && r.studies ? "From published studies" : "From our pages";
  async function more() { setLoad(true); setErr(""); try { const a = await askStudies({ q: q.slice(0, 500), topic: r.topic }); if (a.studies) setSt(a.studies); setErr(a.error ?? ""); } catch { setErr("The studies did not load. Try again."); } setLoad(false); }
  return (
    <div className={`rounded-2xl p-4 ${urgent ? "bg-alert-tint" : r.ai ? "border-[1.5px] border-dashed border-brand/45 bg-paper" : "bg-paper ring-1 ring-line"}`}>
      {urgent ? <p className="mb-2 flex items-center gap-2 font-semibold text-alert"><FirstAid weight="fill" className="size-5" aria-hidden />Get help now</p> : r.kind === "answer" && <span className="tag mb-2 bg-mist text-brand">{r.ai && <Robot weight="duotone" className="size-4" aria-hidden />}{from}</span>}
      <p className="whitespace-pre-line">{r.text}</p>
      {r.points && r.points.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{r.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      {r.figures && <div className="relative mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={r.figures.label}><table className="w-full text-left text-[14px]"><caption className="sr-only">{r.figures.label}</caption><thead><tr className="border-b border-line text-soft">{["Place", "New cases", "Deaths", "Deaths for every 100 cases"].map((h) => <th key={h} scope="col" className="py-1.5 pr-3 align-bottom font-semibold">{h}</th>)}</tr></thead><tbody>{r.figures.rows.map((x) => <tr key={x[0]} className="border-b border-line last:border-0"><th scope="row" className="py-2 pr-3 font-semibold">{x[0]}</th>{x.slice(1).map((v, i) => <td key={i} className="py-2 pr-3 tabular-nums">{v}</td>)}</tr>)}</tbody></table></div>}
      {r.words && r.words.length > 0 && <dl className="mt-3 space-y-2.5">{r.words.map((w) => <div key={w.term}><dt><Link href={w.url} onClick={onLeave} className="link font-semibold">{w.term}</Link></dt><dd>{w.meaning}</dd></div>)}</dl>}
      {r.sources.length > 0 && <Refs l={r.sources} />}
      {r.more?.map((m) => <div key={m.url} className="mt-3 rounded-ctl bg-mist p-3.5"><h3 className="text-[1.05rem] font-semibold">{/^\//.test(m.url) ? <Link href={m.url} onClick={onLeave} className="hover:underline">{m.title}</Link> : <a href={m.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{m.title}</a>}</h3>{m.text && <p className="mt-1">{m.text}</p>}{m.points && <ul className="mt-1.5 list-disc space-y-1 pl-5">{m.points.map((p) => <li key={p}>{p}</li>)}</ul>}<Refs l={m.sources} /></div>)}
      {st && <div className="mt-4 rounded-ctl bg-mist p-3.5"><h3 className="flex items-center gap-2 text-[1.05rem] font-semibold"><Flask weight="duotone" className="size-5 text-brand" aria-hidden />Published studies</h3>{st.failed ? <p className="mt-1 text-soft">The journal database is not answering right now.</p> : !st.items.length ? <p className="mt-1 text-soft">No guidelines, reviews or trials matched this question.</p> : <>{st.disagree && <p className="mt-1.5"><strong>Not every study found an effect.</strong> They may have asked different questions. Read more than one before you draw a conclusion.</p>}<ul>{st.items.map((s) => <StudyItem key={s.id} s={s} />)}</ul><p className="text-[14px] text-soft">The best matches of {st.total.toLocaleString("en-GB")}. A computer sorted the findings from the authors’ words. Ask your care team what they mean for you.</p></>}</div>}
      {r.links.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{r.links.map((l) => <li key={l.url + l.title}>{l.url.startsWith("tel:") ? <a href={l.url} className="btn btn-sm bg-alert text-white hover:bg-deep">{l.title}</a> : l.url === "/account/messages" ? <button type="button" className="btn btn-line btn-sm" onClick={() => { if (last) sessionStorage.setItem("handover", last); onLeave?.(); router.push(patient ? l.url : "/sign-in"); }}>{patient ? l.title : "Sign in to message a care team"}</button> : <Link href={l.url} onClick={onLeave} className="btn btn-line btn-sm">{l.title}</Link>}</li>)}</ul>}
      {err && <p role="alert" className="mt-3 text-[15px] text-alert">{err}</p>}
      {!urgent && (r.kind === "answer" || r.words) && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 text-[15px]">
        {!st && r.research && <button type="button" onClick={more} disabled={load} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 font-semibold text-brand hover:underline"><Flask className="size-4" aria-hidden />{load ? "Searching journals" : "Show published studies"}</button>}
        {r.research && <ResearchLink q={r.research.slice(0, 300)} cancer={r.topic} onClick={onLeave} className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-brand hover:underline"><ArrowSquareOut className="size-4" aria-hidden />Full research report</ResearchLink>}
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(asText(q, { ...r, studies: st })); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setErr("Copying is blocked in this browser."); } }} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 font-semibold text-brand hover:underline">{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? "Copied" : "Copy"}</button></div>}
      {latest && r.next && r.next.length > 0 && <div className="mt-3"><p className="text-[14px] text-soft">You could ask next</p><div className="mt-1.5 flex flex-wrap gap-2">{r.next.map((n) => <button key={n} type="button" disabled={busy} onClick={() => onAsk(n)} className="min-h-10 cursor-pointer rounded-full bg-mist px-3.5 text-left text-[15px] font-semibold hover:bg-line">{n}</button>)}</div></div>}
    </div>
  );
}
/** The conversation. It lives only in this tab's memory: nothing is saved, and it is gone after a reload. */
export function Chat({ patient, tall, onLeave }: { patient: boolean; tall?: boolean; onLeave?: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [detail, setDetail] = useState(false), end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const topic = [...turns].reverse().find((t) => t.r?.topic)?.r?.topic;
  useEffect(() => { const el = end.current?.parentElement; if (!turns.length || !el) return; const mine = [...el.querySelectorAll<HTMLElement>("[data-turn]")].at(-1); el.scrollTo({ top: mine ? el.scrollTop + mine.getBoundingClientRect().top - el.getBoundingClientRect().top - 12 : el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [turns, busy]);
  async function send(text: string) {
    const t = text.trim(); if (!t || busy) return;
    const questions = turns.map((x) => x.q.slice(0, 500)).slice(-5);
    setQ(""); setBusy(true); setTurns((o) => [...o, { q: t }]);
    let done: Partial<Turn>;
    try { const a = await askAssistant({ q: t, questions, topic, detail }); done = a.reply ? { r: a.reply } : { error: a.error }; } catch { done = { error: "No answer came back. Check your connection and try again. In an emergency, call 112." }; }
    setTurns((o) => o.map((x, i) => (i === o.length - 1 ? { ...x, ...done } : x))); setBusy(false); box.current?.focus({ preventScroll: true });
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`min-h-0 flex-1 space-y-4 overflow-y-auto bg-mist p-4 ${tall ? "h-[56dvh] min-h-[340px] flex-none rounded-t-box sm:p-6" : ""}`} role="log" aria-live="polite" aria-label="Conversation" tabIndex={0}>
        <div className="rounded-2xl bg-paper p-4 ring-1 ring-line"><p>Hello. Ask me about cancer symptoms, causes, tests, treatments, statistics or new research. You can also paste a letter or report, and I will explain the medical words in it. I cannot diagnose.</p><p className="mt-2 text-[15px] text-soft">Nothing you type is saved. In an emergency, call <a className="link" href="tel:112">112</a>.</p></div>
        {!turns.length && <div className="flex flex-wrap gap-2">{IDEAS.map((t) => <button key={t} type="button" onClick={() => send(t)} className="min-h-11 cursor-pointer rounded-full bg-paper px-4 text-left text-[15px] font-semibold ring-1 ring-line hover:ring-deep">{t}</button>)}</div>}
        {turns.map((t, i) => <div key={i} data-turn className="space-y-3"><p className="ml-auto line-clamp-6 w-fit max-w-[88%] whitespace-pre-line break-words rounded-2xl bg-deep px-4 py-2.5 text-white"><span className="sr-only">You asked: </span>{t.q}</p>{t.r ? <Answer r={t.r} q={t.q} patient={patient} last={turns.map((x) => x.q).slice(-3).join("\n").slice(-1500)} latest={i === turns.length - 1} busy={busy} onLeave={onLeave} onAsk={send} /> : t.error ? <p role="alert" className="rounded-2xl bg-alert-tint p-4 text-alert">{t.error}</p> : <p className="w-fit rounded-2xl bg-paper px-4 py-3 text-soft ring-1 ring-line"><span role="status">Checking our pages and sources</span></p>}</div>)}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(q); }} className={`border-t border-line bg-paper p-3 ${tall ? "rounded-b-box sm:p-4" : ""}`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div role="group" aria-label="Length of answers" className="flex rounded-full bg-mist p-0.5">{([["Short", false], ["Detailed", true]] as const).map(([n, v]) => <button key={n} type="button" aria-pressed={detail === v} onClick={() => setDetail(v)} className={`min-h-9 cursor-pointer rounded-full px-3.5 text-[14px] font-semibold ${detail === v ? "bg-deep text-white" : ""}`}>{n}</button>)}</div>{turns.length > 0 && <button type="button" disabled={busy} onClick={() => { setTurns([]); box.current?.focus(); }} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-[14px] font-semibold text-brand hover:underline"><ClipboardText className="size-4" aria-hidden />Start again</button>}</div>
        <div className="flex items-end gap-2"><label htmlFor={tall ? "ask-page" : "ask"} className="sr-only">Your question</label><textarea ref={box} id={tall ? "ask-page" : "ask"} rows={1} value={q} maxLength={6000} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(q); } }} placeholder="Ask a question, or paste text" className="input max-h-32 min-h-12 flex-1 resize-none py-3 [field-sizing:content]" /><button disabled={busy || !q.trim()} aria-label="Send" className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-brand text-white hover:bg-deep disabled:opacity-40"><ArrowUp weight="bold" className="size-5" aria-hidden /></button></div>
        <p role="note" className="mt-2 text-[13px] leading-snug text-soft">{NOTE}</p>
      </form>
    </div>
  );
}
/** The round button on every page. It opens the same conversation in a panel. */
export function AssistantButton({ patient }: { patient: boolean }) {
  const [open, setOpen] = useState(false), [used, setUsed] = useState(false), path = usePathname(), btn = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setTimeout(() => btn.current?.focus(), 0); };
  useEffect(() => { if (open) panel.current?.querySelector("textarea")?.focus(); }, [open]);
  if (path === "/assistant" || path.startsWith("/visit") || path.endsWith("/view")) return null;
  return (
    <div data-assistant className="print:hidden">
      <button ref={btn} type="button" onClick={() => { setUsed(true); setOpen(true); }} aria-expanded={open} aria-haspopup="dialog" hidden={open} className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 cursor-pointer items-center gap-2 rounded-full bg-deep px-5 font-semibold text-white shadow-[0_6px_20px_rgba(10,13,20,.28)] ring-2 ring-white hover:bg-brand sm:bottom-6 sm:right-6 [&[hidden]]:hidden"><ChatCircleDots weight="fill" className="size-6 text-sky" aria-hidden />Ask</button>
      {used && <div ref={panel} role="dialog" aria-label="Ask about cancer" hidden={!open} onKeyDown={(e) => { if (e.key === "Escape") close(); }} className="fixed inset-x-0 bottom-0 z-40 flex h-[min(88dvh,720px)] flex-col overflow-hidden rounded-t-box bg-paper shadow-[0_20px_60px_-10px_rgba(10,13,20,.55)] ring-1 ring-line sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(76dvh,680px)] sm:w-[410px] sm:rounded-box [&[hidden]]:hidden">
        <div className="flex items-center justify-between bg-deep py-2 pl-5 pr-2 text-white"><h2 className="font-head text-lg text-white">Ask about cancer</h2><div className="flex items-center"><Link href="/assistant" className="inline-flex min-h-11 items-center px-3 text-[15px] text-white/80 underline underline-offset-4 hover:text-white">Full page</Link><button type="button" onClick={close} aria-label="Close" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/15"><X className="size-5" aria-hidden /></button></div></div>
        <Chat patient={patient} onLeave={() => setOpen(false)} />
      </div>}
    </div>
  );
}
