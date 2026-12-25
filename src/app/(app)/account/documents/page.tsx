import Link from "next/link";
import { ChatCircleText, FileImage, FilePdf, FileText } from "@phosphor-icons/react/dist/ssr";
import { box, bytes, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { day } from "@/components/ui";
import { deleteDocument, uploadDocument } from "@/app/care-actions";
import { accountsOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { DOC_KINDS } from "@/content/records";
import { record } from "@/server/care";
export const metadata = { title: "Scans and documents" };
const Icon = ({ mime }: { mime: string }) => { const I = mime.startsWith("image/") || mime === "application/dicom" ? FileImage : mime === "application/pdf" ? FilePdf : FileText; return <I weight="duotone" className="size-8 shrink-0 text-brand" aria-hidden />; };
export default async function Page() {
  const { user } = await requireUser();
  const r = accountsOpen && user.role === "PATIENT" ? await record(user.id, { forPatient: true }) : null;
  const sharing = r?.care.length ?? 0;
  return (
    <div className="space-y-6"><h1>Scans and documents</h1>
      <section className={box}><h2 className="text-xl">Share a scan or report</h2>
        <p className="mb-5 mt-2 max-w-[62ch] text-soft">MRI, CT, PET, ultrasound, X-ray and mammogram images, pathology and biopsy reports, and lab results. {sharing ? `Your ${sharing === 1 ? "doctor" : `${sharing} doctors`} will be told and can review it.` : "Doctors can see it once you share your record with them when booking."} Files are encrypted. PDF, JPEG, PNG, WebP or DICOM (.dcm), up to 4 MB.</p>
        <Form action={uploadDocument} className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2"><Field label="File" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm,application/pdf,image/*,application/dicom" /></div>
          <Field label="What is it?" name="kind" options={[...DOC_KINDS]} />
          <Field label="Date of the scan or test (optional)" name="studyDate" type="date" max={new Date().toISOString().slice(0, 10)} />
          <Field label="Body area (optional)" name="bodyPart" maxLength={80} placeholder="For example left breast, prostate" />
          <Field label="Note for your doctor (optional)" name="note" maxLength={300} />
          <div><Submit>Upload</Submit></div>
        </Form></section>
      <section className={box}><h2 className="text-xl">Your documents</h2>
        {r?.documents.length ? <ul className="mt-4 divide-y divide-line">{r.documents.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-4 py-4"><Icon mime={d.mime} />
          <div className="min-w-0 flex-1"><Link href={`/account/documents/${d.id}/view`} className="link font-semibold">{d.kind}{d.bodyPart ? `, ${d.bodyPart}` : ""}</Link>
            <span className="block text-[15px] text-soft">{d.studyDate ? `Done ${day(new Date(d.studyDate))} · ` : ""}{bytes(d.size)} · added {day(d.createdAt)} by {d.uploadedBy === user.id ? "you" : r.names.get(d.uploadedBy)}</span>
            {d.reviews.length > 0 && <span className="tag mt-1.5 bg-deep text-white"><ChatCircleText weight="fill" className="size-4" aria-hidden />Doctor feedback</span>}</div>
          {d.uploadedBy === user.id && <form action={deleteDocument}><input type="hidden" name="id" value={d.id} /><button className="btn btn-line btn-sm">Delete<span className="sr-only"> {d.name}</span></button></form>}</li>)}</ul> : <div className="mt-4"><Empty>No documents yet.</Empty></div>}</section>
    </div>
  );
}
