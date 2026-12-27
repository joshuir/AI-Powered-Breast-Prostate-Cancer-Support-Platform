import { ArrowSquareOut, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { bytes } from "./care";
import { day, dayTime, DoctorBox, DoctorTag } from "./ui";
import { MarkedImage } from "./marked-image";
import { ScanViewer } from "./scan-viewer";
import type { readDocument } from "@/server/care";

type D = NonNullable<Awaited<ReturnType<typeof readDocument>>>;
export const isImage = (mime: string) => /^image\/(png|jpeg|webp)$/.test(mime);
/** What the scan viewer needs: this file and the other slices of the same scan. */
export const scanFiles = (d: D) => { const files = d.series.map((x) => ({ id: x.id, name: x.name, url: x.id === d.doc.id && d.inline ? d.inline : `/account/documents/${x.id}` })); return { files, start: Math.max(0, files.findIndex((x) => x.id === d.doc.id)) }; };
/** The file itself: an image or scan with the latest marks, or a link for PDFs. */
export function DocumentFile({ d, showMarks = true }: { d: D; showMarks?: boolean }) {
  const href = `/account/documents/${d.doc.id}`;
  return (
    <div className="space-y-3">
      {isImage(d.doc.mime) ? <MarkedImage src={d.inline ?? `${href}?view=1`} alt={`${d.doc.kind}${d.doc.bodyPart ? `, ${d.doc.bodyPart}` : ""}`} marks={showMarks ? d.reviews.find((r) => r.marks.length)?.marks ?? [] : []} />
        : d.doc.mime === "application/dicom" ? <ScanViewer {...scanFiles(d)} markFile={d.doc.id} marks={showMarks ? d.reviews.find((r) => r.marks.length)?.marks ?? [] : []} />
        : <p className="rounded-box bg-mist p-5">This is a PDF document.</p>}
      <div className="flex flex-wrap gap-2">{d.doc.mime === "application/pdf" && !d.inline && <a href={`${href}?view=1`} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">Open<ArrowSquareOut className="size-4" aria-hidden /></a>}<a href={d.inline ?? href} download={d.inline ? d.doc.name : undefined} className="btn btn-line btn-sm"><DownloadSimple className="size-4" aria-hidden />Download</a></div>
    </div>
  );
}
export function DocumentFacts({ d }: { d: D }) {
  return <dl className="grid gap-4 sm:grid-cols-3">{[["Type", d.doc.kind], ["Body area", d.doc.bodyPart || "Not given"], ["Date of scan or test", d.doc.studyDate ? day(new Date(d.doc.studyDate)) : "Not given"], ["Added", `${dayTime(d.doc.createdAt)} by ${d.names.get(d.doc.uploadedBy)}`], ["File", `${d.doc.name}, ${bytes(d.doc.size)}`], ...(d.doc.note ? [["Note", d.doc.note]] : [])].map(([k, v]) => <div key={k}><dt className="text-[15px] text-soft">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>;
}
export function Reviews({ d }: { d: D }) {
  if (!d.reviews.length) return null;
  return <div className="space-y-4">{d.reviews.map((r) => <DoctorBox key={r.id}><DoctorTag>{d.names.get(r.authorId)}, {dayTime(r.createdAt)}</DoctorTag><p className="mt-3 whitespace-pre-line">{r.body}</p>{r.marks.length > 0 && <ol className="mt-3 space-y-1 text-[15px]">{r.marks.map((m, i) => <li key={i} className="flex gap-2"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-[12px] font-bold text-white">{i + 1}</span>{m.label || "Marked area"}</li>)}</ol>}</DoctorBox>)}</div>;
}
