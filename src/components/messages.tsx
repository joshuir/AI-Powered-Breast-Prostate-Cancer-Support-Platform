"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Checks, PaperPlaneRight, Paperclip } from "@phosphor-icons/react";
import { readThread, writeMessage } from "@/app/message-actions";
import type { Line } from "@/server/messages";

const time = (s: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(new Date(s)), dayOf = (s: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Accra" }).format(new Date(s));
/** One conversation. New messages arrive every few seconds while it is open and in view. */
export function Thread({ other, name, first, canWrite, docs, staff }: { other: string; name: string; first: Line[]; canWrite: boolean; docs: { id: string; label: string }[]; staff: boolean }) {
  const [lines, setLines] = useState(first), [text, setText] = useState(""), [doc, setDoc] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), list = useRef<HTMLDivElement>(null), n = useRef(0);
  useEffect(() => { const t = sessionStorage.getItem("handover"); if (t && !staff) { setText(t); sessionStorage.removeItem("handover"); } }, [staff]);
  useEffect(() => { const t = setInterval(async () => { if (document.hidden) return; const r = await readThread(other).catch(() => null); if (r) setLines((o) => (r.lines.length >= o.length ? r.lines : o)); }, 6000); return () => clearInterval(t); }, [other]);
  useEffect(() => { if (lines.length !== n.current) { n.current = lines.length; list.current?.scrollTo({ top: list.current.scrollHeight }); } }, [lines]);
  const send = async () => { if (busy) return; if (!text.trim()) return setError("Write a message first"); setBusy(true); setError(""); const r = await writeMessage(other, text, doc).catch(() => ({ error: "It could not be sent. Check your connection and try again." }) as { error?: string; lines?: Line[] }); setBusy(false); if (r.error) return setError(r.error); setText(""); setDoc(""); if (r.lines) setLines(r.lines); };
  return (
    <section aria-label={`Conversation with ${name}`} className="flex min-h-[60vh] flex-col rounded-box bg-paper lg:max-h-[74vh]">
      <header className="flex items-center gap-3 border-b border-line p-4 sm:px-6"><Link href={staff ? "/clinic/messages" : "/account/messages"} aria-label="All conversations" className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-mist lg:hidden"><ArrowLeft className="size-5" aria-hidden /></Link><h2 className="text-xl">{name}</h2>{staff && <Link href={`/clinic/patients/${other}`} className="link ml-auto inline-flex min-h-11 items-center text-[15px]">Open record</Link>}</header>
      <div ref={list} tabIndex={0} role="log" aria-label="Messages" className="flex-1 space-y-2 overflow-y-auto p-4 sm:p-6">
        {!lines.length && <p className="text-soft">No messages yet. {canWrite ? "Write the first one below." : ""}</p>}
        {lines.map((l, i) => <div key={l.id}>{(!i || dayOf(l.at) !== dayOf(lines[i - 1].at)) && <p className="py-3 text-center text-[14px] text-soft">{dayOf(l.at)}</p>}
          <div className={`flex ${l.mine ? "justify-end" : ""}`}><div className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[70%] ${l.mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-mist"}`}><span className="sr-only">{l.mine ? "You" : name}: </span><p className="whitespace-pre-line break-words">{l.body}</p>
            {l.document && <Link href={staff ? `/clinic/documents/${l.document.id}` : `/account/documents/${l.document.id}/view`} className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 font-semibold underline underline-offset-4"><Paperclip className="size-4" aria-hidden />{l.document.kind}</Link>}
            <p className={`mt-0.5 flex items-center justify-end gap-1 text-[13px] ${l.mine ? "text-white/80" : "text-soft"}`}>{time(l.at)}{l.mine && (l.read ? <Checks className="size-4" aria-label="Read" /> : <Check className="size-4" aria-label="Sent" />)}</p></div></div></div>)}
      </div>
      {canWrite ? <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line p-4 sm:px-6">
        <label htmlFor="msg" className="sr-only">Message to {name}</label><textarea id="msg" rows={3} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} placeholder="Write a message" className="input py-3" aria-invalid={error ? true : undefined} aria-describedby={error ? "msg-e" : undefined} />
        {error && <p id="msg-e" role="alert" className="mt-1.5 font-semibold text-alert">{error}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">{docs.length > 0 ? <label className="flex min-w-0 items-center gap-2 text-[15px]"><Paperclip className="size-5 shrink-0" aria-hidden /><span className="sr-only">Attach a document</span><select value={doc} onChange={(e) => setDoc(e.target.value)} className="input !min-h-11 max-w-[240px] !py-0"><option value="">Attach a document</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label> : <span />}<button className="btn btn-main" disabled={busy}><PaperPlaneRight weight="fill" className="size-5" aria-hidden />{busy ? "Sending" : "Send"}</button></div>
      </form> : <p className="border-t border-line p-4 text-soft sm:px-6">You can read this conversation, but not write in it, because {name} is no longer looking after you.</p>}
    </section>
  );
}
