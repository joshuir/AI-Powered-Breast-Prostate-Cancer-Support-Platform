"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChatCircleDots, FirstAid, Robot, X } from "@phosphor-icons/react";
import { askAssistant } from "@/app/assistant-actions";
import type { Reply } from "@/server/assistant";

type Turn = { q: string; r?: Reply; error?: string };
const IDEAS = ["What are the signs of cervical cancer?", "What happens in a biopsy?", "How is prostate cancer treated?", "Where is the nearest hospital?"];
const NOTE = "AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice.";

function Answer({ r, patient, last, onLeave }: { r: Reply; patient: boolean; last: string; onLeave?: () => void }) {
  const router = useRouter(), urgent = r.kind === "urgent";
  const out = (u: string) => /^https?:/.test(u);
  return (
    <div className={`rounded-2xl p-4 ${urgent ? "bg-alert-tint" : r.ai ? "border-[1.5px] border-dashed border-brand/45 bg-paper" : "bg-paper ring-1 ring-line"}`}>
      {urgent ? <p className="mb-2 flex items-center gap-2 font-semibold text-alert"><FirstAid weight="fill" className="size-5" aria-hidden />Get help now</p> : r.kind === "answer" && <span className="tag mb-2 bg-mist text-brand">{r.ai && <Robot weight="duotone" className="size-4" aria-hidden />}{r.ai ? "Written by AI from our pages" : "From our pages"}</span>}
      <p className="whitespace-pre-line">{r.text}</p>
      {r.points && r.points.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{r.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      {r.links.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{r.links.map((l) => <li key={l.url + l.title}>{l.url.startsWith("tel:") ? <a href={l.url} className="btn btn-sm bg-alert text-white hover:bg-deep">{l.title}</a> : l.url === "/account/messages" ? <button type="button" className="btn btn-line btn-sm" onClick={() => { if (last) sessionStorage.setItem("handover", last); onLeave?.(); router.push(patient ? l.url : "/sign-in"); }}>{patient ? l.title : "Sign in to message a care team"}</button> : <Link href={l.url} onClick={onLeave} className="btn btn-line btn-sm">{l.title}</Link>}</li>)}</ul>}
      {r.sources.length > 0 && <details className="mt-3 text-[15px]"><summary className="link min-h-9 cursor-pointer content-center">Sources ({r.sources.length})</summary><ol className="mt-1 list-decimal space-y-1 pl-5">{r.sources.map((s) => <li key={s.url}>{out(s.url) ? <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<span className="sr-only"> (opens in a new tab)</span></a> : s.title}, {s.by}</li>)}</ol></details>}
    </div>
  );
}
/** The conversation. It lives only in this tab's memory: nothing is saved, and it is gone after a reload. */
export function Chat({ patient, tall, onLeave }: { patient: boolean; tall?: boolean; onLeave?: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false), end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const topic = [...turns].reverse().find((t) => t.r?.topic)?.r?.topic;
  useEffect(() => { const el = end.current?.parentElement; if (turns.length && el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [turns, busy]);
  async function send(text: string) {
    const t = text.trim(); if (!t || busy) return;
    const questions = turns.map((x) => x.q).slice(-5);
    setQ(""); setBusy(true); setTurns((o) => [...o, { q: t }]);
    let done: Partial<Turn>;
    try { const a = await askAssistant({ q: t, questions, topic }); done = a.reply ? { r: a.reply } : { error: a.error }; } catch { done = { error: "No answer came back. Check your connection and try again. In an emergency, call 112." }; }
    setTurns((o) => o.map((x, i) => (i === o.length - 1 ? { ...x, ...done } : x))); setBusy(false); box.current?.focus();
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`min-h-0 flex-1 space-y-4 overflow-y-auto bg-mist p-4 ${tall ? "h-[56dvh] min-h-[340px] flex-none rounded-t-box sm:p-6" : ""}`} role="log" aria-live="polite" aria-label="Conversation" tabIndex={0}>
        <div className="rounded-2xl bg-paper p-4 ring-1 ring-line"><p>Hello. Ask me about cancer symptoms, tests, treatments or medical words. I explain, but I cannot diagnose.</p><p className="mt-2 text-[15px] text-soft">Nothing you type is saved. In an emergency, call <a className="link" href="tel:112">112</a>.</p></div>
        {!turns.length && <div className="flex flex-wrap gap-2">{IDEAS.map((t) => <button key={t} type="button" onClick={() => send(t)} className="min-h-11 cursor-pointer rounded-full bg-paper px-4 text-left text-[15px] font-semibold ring-1 ring-line hover:ring-deep">{t}</button>)}</div>}
        {turns.map((t, i) => <div key={i} className="space-y-3"><p className="ml-auto w-fit max-w-[88%] break-words rounded-2xl bg-deep px-4 py-2.5 text-white"><span className="sr-only">You asked: </span>{t.q}</p>{t.r ? <Answer r={t.r} patient={patient} last={turns.map((x) => x.q).slice(-3).join("\n")} onLeave={onLeave} /> : t.error ? <p role="alert" className="rounded-2xl bg-alert-tint p-4 text-alert">{t.error}</p> : <p className="w-fit rounded-2xl bg-paper px-4 py-3 text-soft ring-1 ring-line">Looking through our pages</p>}</div>)}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(q); }} className={`border-t border-line bg-paper p-3 ${tall ? "rounded-b-box sm:p-4" : ""}`}>
        <div className="flex items-end gap-2"><label htmlFor={tall ? "ask-page" : "ask"} className="sr-only">Your question</label><textarea ref={box} id={tall ? "ask-page" : "ask"} rows={1} value={q} maxLength={500} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(q); } }} placeholder="Ask a question" className="input max-h-32 min-h-12 flex-1 resize-none py-3 [field-sizing:content]" /><button disabled={busy || !q.trim()} aria-label="Send" className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-brand text-white hover:bg-deep disabled:opacity-40"><ArrowUp weight="bold" className="size-5" aria-hidden /></button></div>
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
