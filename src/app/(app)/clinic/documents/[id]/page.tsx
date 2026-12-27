import Link from "next/link";
import { notFound } from "next/navigation";
import { Annotator } from "@/components/annotator";
import { box } from "@/components/care";
import { DocumentFacts, DocumentFile, isImage, Reviews, scanFiles } from "@/components/document-view";
import { requireUser } from "@/server/auth/current";
import { readDocument } from "@/server/care";
export const metadata = { title: "Review document" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser("records.view_assigned"), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await readDocument(id, user);
  if (!d) notFound();
  const img = isImage(d.doc.mime), dicom = d.doc.mime === "application/dicom";
  return (
    <div className="space-y-6"><div><Link href={`/clinic/patients/${d.doc.patientId}#documents`} className="link text-[15px]">Back to {d.names.get(d.doc.patientId)}</Link><h1 className="mt-2">{d.doc.kind}</h1></div>
      <section className={box}><DocumentFacts d={d} /></section>
      {!img && !dicom && <section className={box}><DocumentFile d={d} /></section>}
      <section className={box}><h2 className="mb-4 text-xl">{d.reviews.length ? "Add feedback" : "Review this document"}</h2><Annotator documentId={id} src={img ? d.inline ?? `/account/documents/${id}?view=1` : undefined} alt={d.doc.kind} scan={dicom ? scanFiles(d) : undefined} />{(img || dicom) && <div className="mt-4"><a href={d.inline ?? `/account/documents/${id}`} download={d.inline ? d.doc.name : undefined} className="link text-[15px]">Download the original file</a></div>}</section>
      {d.reviews.length > 0 && <section className={box}><h2 className="mb-4 text-xl">Earlier feedback</h2><Reviews d={d} /></section>}
    </div>
  );
}
