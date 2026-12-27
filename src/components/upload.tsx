"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, UploadSimple, WarningCircle } from "@phosphor-icons/react";
import { uploadDocument } from "@/app/care-actions";
import { DOC_KINDS } from "@/content/records";

const SMALL = 4 * 1024 * 1024, MAX = 60 * 1024 * 1024;
type Line = { name: string; pct: number; done?: boolean; error?: string };
/** Adds one or many files to a record. Small files go in one request; larger scans are sent in pieces with progress. */
export function UploadForm({ patientId, compact }: { patientId?: string; compact?: boolean }) {
  const form = useRef<HTMLFormElement>(null), router = useRouter(), [lines, setLines] = useState<Line[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState<{ file?: string; kind?: string; studyDate?: string }>({});
  const set = (i: number, l: Partial<Line>) => setLines((x) => x.map((y, j) => (j === i ? { ...y, ...l } : y)));
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const f = new FormData(form.current!), files = f.getAll("file").filter((x): x is File => x instanceof File && x.size > 0), kind = String(f.get("kind")), studyDate = String(f.get("studyDate") ?? ""), bodyPart = String(f.get("bodyPart") ?? ""), note = String(f.get("note") ?? "");
    const wrong = { ...(files.length ? files.length > 300 ? { file: "Choose up to 300 files at a time" } : files.some((x) => x.size > MAX) ? { file: "Each file can be up to 60 MB" } : {} : { file: "Choose a file" }), ...(kind ? {} : { kind: "Choose what kind of document this is" }), ...(studyDate && Date.parse(studyDate) > Date.now() + 86_400_000 ? { studyDate: "Choose the date of the scan or test, not a future date" } : {}) };
    setError(wrong); if (Object.keys(wrong).length) { form.current!.querySelector<HTMLElement>(`[name=${Object.keys(wrong)[0]}]`)?.focus(); return; }
    setBusy(true); setLines(files.map((x) => ({ name: x.name, pct: 0 }))); let good = 0;
    for (const [i, file] of files.entries()) {
      try {
        if (file.size <= SMALL) { const d = new FormData(); for (const [k, v] of Object.entries({ kind, studyDate, bodyPart, note, patientId: patientId ?? "" })) d.set(k, v); d.set("file", file); const r = await uploadDocument({}, d); if (!r.ok) throw new Error(r.errors?.file ?? r.errors?.kind ?? r.message ?? "It could not be added."); }
        else {
          const json = (body: object) => fetch("/api/files", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; });
          const { id, part } = await json({ name: file.name, size: file.size, kind, studyDate, bodyPart, note, ...(patientId ? { patientId } : {}) }), n = Math.ceil(file.size / part);
          for (let k = 0; k < n; k++) for (let go = 0; ; go++) { // a weak connection gets three tries for each piece
            const r = await fetch(`/api/files?id=${id}&n=${k}`, { method: "PUT", body: file.slice(k * part, (k + 1) * part) }).catch(() => null);
            if (r?.ok) { set(i, { pct: (k + 1) / n }); break; }
            if (go === 2 || (r && r.status < 500)) throw new Error((await r?.json().catch(() => null))?.error ?? "The connection was lost. Please try again."); await new Promise((w) => setTimeout(w, 1000 * (go + 1)));
          }
          await json({ done: id });
        }
        set(i, { pct: 1, done: true }); good++;
      } catch (x) { set(i, { error: (x as Error).message }); }
    }
    setBusy(false); if (good === files.length) form.current!.reset(); router.refresh();
  };
  const field = "mb-1.5 block font-semibold", err = (k: keyof typeof error) => error[k] && <p id={`up-${k}`} className="mt-1.5 font-semibold text-alert">{error[k]}</p>, att = (k: keyof typeof error) => ({ "aria-invalid": error[k] ? true : undefined, "aria-describedby": error[k] ? `up-${k}` : undefined }), finished = lines.filter((l) => l.done).length;
  return (
    <form ref={form} onSubmit={send} noValidate className="grid gap-5 md:grid-cols-2">
      <div className={compact ? "" : "md:col-span-2"}><label htmlFor="up-f" className={field}>File</label><input id="up-f" name="file" type="file" multiple {...att("file")} accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm,application/pdf,image/*,application/dicom" className="input py-2" />{!compact && <p className="mt-1.5 text-[15px] text-soft">Choose several files at once for a scan made of many slices.</p>}{err("file")}</div>
      <div><label htmlFor="up-k" className={field}>What is it?</label><select id="up-k" name="kind" defaultValue="" {...att("kind")} className="input"><option value="">Choose one</option>{DOC_KINDS.map((k) => <option key={k}>{k}</option>)}</select>{err("kind")}</div>
      <div><label htmlFor="up-d" className={field}>Date of the scan or test (optional)</label><input id="up-d" name="studyDate" type="date" {...att("studyDate")} className="input" />{err("studyDate")}</div>
      <div><label htmlFor="up-b" className={field}>Body area (optional)</label><input id="up-b" name="bodyPart" maxLength={80} placeholder="For example, left breast" className="input" /></div>
      {!compact && <div className="md:col-span-2"><label htmlFor="up-n" className={field}>Note for your doctor (optional)</label><input id="up-n" name="note" maxLength={300} className="input" /></div>}
      <div className="md:col-span-2"><button className="btn btn-main" disabled={busy}><UploadSimple className="size-5" aria-hidden />{busy ? "Please wait" : "Upload"}</button></div>
      {lines.length > 0 && <div role="status" className="md:col-span-2"><p className="font-semibold">{busy ? `Uploading ${finished + 1 > lines.length ? lines.length : finished + 1} of ${lines.length}` : finished === lines.length ? `Uploaded ${lines.length === 1 ? lines[0].name : `${lines.length} files`}` : `${finished} of ${lines.length} uploaded`}</p>
        <ul className="mt-2 max-h-60 space-y-2 overflow-auto">{lines.filter((l) => lines.length < 6 || l.error || (!l.done && l.pct > 0)).map((l) => <li key={l.name} className="text-[15px]"><span className="flex items-center gap-2">{l.done ? <CheckCircle weight="fill" className="size-5 text-brand" aria-label="Done" /> : l.error ? <WarningCircle weight="fill" className="size-5 text-alert" aria-label="Failed" /> : null}<span className="min-w-0 truncate">{l.name}</span></span>{l.error ? <span className="text-alert">{l.error}</span> : !l.done && <progress value={l.pct} max={1} className="mt-1 h-2 w-full accent-brand" aria-label={l.name} />}</li>)}</ul></div>}
    </form>
  );
}
