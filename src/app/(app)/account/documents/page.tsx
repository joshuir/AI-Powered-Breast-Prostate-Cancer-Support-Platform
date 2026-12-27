import Link from "next/link";
import { ChatCircleText, FileImage, FilePdf, FileText } from "@phosphor-icons/react/dist/ssr";
import { box, bytes, Empty } from "@/components/care";
import { day } from "@/components/ui";
import { UploadForm } from "@/components/upload";
import { deleteDocument } from "@/app/care-actions";
import { dataOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { groupScans } from "@/lib/scans";
import { record } from "@/server/care";
export const metadata = { title: "Scans and documents" };
const Icon = ({ mime }: { mime: string }) => { const I = mime.startsWith("image/") || mime === "application/dicom" ? FileImage : mime === "application/pdf" ? FilePdf : FileText; return <I weight="duotone" className="size-8 shrink-0 text-brand" aria-hidden />; };
export default async function Page() {
  const { user } = await requireUser();
  const r = dataOpen && user.role === "PATIENT" ? await record(user.id, { forPatient: true }) : null;
  const sharing = r?.care.length ?? 0;
  return (
    <div className="space-y-6"><h1>Scans and documents</h1>
      <section className={box}><h2 className="text-xl">Share a scan or report</h2>
        <p className="mb-5 mt-2 max-w-[62ch] text-soft">MRI, CT, PET, ultrasound, X-ray and mammogram images, pathology and biopsy reports, and lab results. {sharing ? `Your ${sharing === 1 ? "doctor" : `${sharing} doctors`} will be told and can review it.` : "Doctors can see it once you share your record with them when booking."} Files are encrypted. PDF, JPEG, PNG, WebP or DICOM, up to 60 MB each.</p>
        <UploadForm /></section>
      <section className={box}><h2 className="text-xl">Your documents</h2>
        {r?.documents.length ? <ul className="mt-4 divide-y divide-line">{groupScans(r.documents).map((d) => <li key={d.id} className="flex flex-wrap items-center gap-4 py-4"><Icon mime={d.mime} />
          <div className="min-w-0 flex-1"><Link href={`/account/documents/${d.id}/view`} className="link font-semibold">{d.kind}{d.bodyPart ? `, ${d.bodyPart}` : ""}</Link>
            <span className="block text-[15px] text-soft">{d.studyDate ? `Done ${day(new Date(d.studyDate))} · ` : ""}{d.slices.length > 1 ? `${d.slices.length} slices · ` : ""}{bytes(d.slices.reduce((n, x) => n + x.size, 0))} · added {day(d.createdAt)} by {d.uploadedBy === user.id ? "you" : r.names.get(d.uploadedBy)}</span>
            {d.reviews.length > 0 && <span className="tag mt-1.5 bg-deep text-white"><ChatCircleText weight="fill" className="size-4" aria-hidden />Doctor feedback</span>}</div>
          {d.uploadedBy === user.id && <form action={deleteDocument}>{d.slices.map((x) => <input key={x.id} type="hidden" name="id" value={x.id} />)}<button className="btn btn-line btn-sm">Delete<span className="sr-only"> {d.name}</span></button></form>}</li>)}</ul> : <div className="mt-4"><Empty>No documents yet.</Empty></div>}</section>
    </div>
  );
}
