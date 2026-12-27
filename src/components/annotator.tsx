"use client";
import { useRef, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { Field, Form, Submit } from "./form";
import { ScanViewer } from "./scan-viewer";
import { reviewDocument } from "@/app/care-actions";

type M = { x: number; y: number; label: string; f?: number };
/** Doctors tap the image to place numbered marks, label them, and write feedback. Keyboard users add a mark and move it with the sliders. */
export function Annotator({ documentId, src, alt, scan }: { documentId: string; src?: string; alt: string; scan?: { files: { id: string; url: string; name: string }[]; start: number } }) {
  const [marks, setMarks] = useState<M[]>([]), box = useRef<HTMLDivElement>(null);
  const set = (i: number, m: Partial<M>) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const place = (e: React.MouseEvent) => { const r = box.current!.getBoundingClientRect(); if (marks.length < 20) setMarks((ms) => [...ms, { x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4), label: "" }]); };
  return (
    <Form action={reviewDocument} className="space-y-5" onDone={() => setMarks([])}>
      <input type="hidden" name="documentId" value={documentId} /><input type="hidden" name="marks" value={JSON.stringify(marks)} />
      {(src || scan) && <div>
        <p className="mb-2 text-[15px] text-soft">{scan ? "Choose Mark, then tap the scan to mark an area." : "Tap the image to mark an area."} Marks are numbered and shown to the patient with your labels.</p>
        {scan ? <ScanViewer {...scan} markFile={documentId} marks={marks} onMark={(m) => setMarks((ms) => (ms.length < 20 ? [...ms, m] : ms))} /> : <div className="flex justify-center overflow-hidden rounded-box bg-ink"><div ref={box} onClick={place} className="relative cursor-crosshair">
          {/* eslint-disable-next-line @next/next/no-img-element -- private file from our own route */}
          <img src={src} alt={alt} draggable={false} className="block max-h-[70vh] w-auto max-w-full select-none" />
          {marks.map((m, i) => <span key={i} aria-hidden style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} className="pointer-events-none absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand text-[13px] font-bold text-white shadow">{i + 1}</span>)}
        </div></div>}
        <ol className="mt-4 space-y-3">{marks.map((m, i) => <li key={i} className="rounded-ctl bg-mist p-3">
          <div className="flex items-center gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-[13px] font-bold text-white">{i + 1}</span>
            <label className="sr-only" htmlFor={`m${i}`}>Label for mark {i + 1}</label><input id={`m${i}`} value={m.label} maxLength={200} onChange={(e) => set(i, { label: e.target.value })} placeholder="What is here?" className="input min-w-0 flex-1" />
            <button type="button" onClick={() => setMarks((ms) => ms.filter((_, j) => j !== i))} className="btn btn-line btn-sm" aria-label={`Remove mark ${i + 1}`}><Trash className="size-4" aria-hidden /></button></div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">{(["x", "y"] as const).map((k) => <label key={k} className="flex items-center gap-2 text-[14px]">{k === "x" ? "Across" : "Down"}<input type="range" min={0} max={1} step={0.01} value={m[k]} onChange={(e) => set(i, { [k]: Number(e.target.value) })} className="flex-1 accent-brand" /></label>)}</div>
        </li>)}</ol>
        <button type="button" onClick={() => marks.length < 20 && setMarks((ms) => [...ms, { x: 0.5, y: 0.5, label: "" }])} className="btn btn-line btn-sm mt-3"><Plus className="size-4" aria-hidden />Add a mark</button>
      </div>}
      <Field label="Feedback for the patient" name="body" rows={5} hint="Plain words. Explain what you see and the next step. The patient sees this with your name." />
      <Submit>Send feedback</Submit>
    </Form>
  );
}
