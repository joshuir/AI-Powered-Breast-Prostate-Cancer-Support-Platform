import { box, bytes, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { day } from "@/components/ui";
import { deleteDocument, uploadDocument } from "@/app/care-actions";
import { accountsOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { DOC_KINDS } from "@/content/records";
import { record } from "@/server/care";
export const metadata = { title: "My documents" };
export default async function Page() {
  const { user } = await requireUser();
  const r = accountsOpen && user.role === "PATIENT" ? await record(user.id, { forPatient: true }) : null;
  return (
    <div className="space-y-6"><h1>Documents</h1>
      <section className={box}><h2 className="text-xl">Add a document</h2><p className="mb-5 mt-2 max-w-[60ch] text-soft">Scans, reports and letters you add can be seen by the clinicians you share your record with. PDF, JPEG, PNG, WebP or DICOM, up to 4 MB. Files are encrypted.</p>
        <Form action={uploadDocument} className="grid gap-5 md:grid-cols-2"><Field label="What is it?" name="kind" options={[...DOC_KINDS]} /><Field label="Short note (optional)" name="note" maxLength={300} /><div className="md:col-span-2"><Field label="File" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm,application/pdf,image/*,application/dicom" /></div><div><Submit>Upload</Submit></div></Form></section>
      <section className={box}><h2 className="text-xl">Your documents</h2>
        {r?.documents.length ? <ul className="mt-4 divide-y divide-line">{r.documents.map((d) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><span className="min-w-0"><a href={`/account/documents/${d.id}`} className="link break-all">{d.name}</a><span className="block text-[15px] text-soft">{d.kind} · {bytes(d.size)} · added {day(d.createdAt)} by {d.uploadedBy === user.id ? "you" : r.names.get(d.uploadedBy)}{d.note && ` · ${d.note}`}</span></span>{d.uploadedBy === user.id && <form action={deleteDocument}><input type="hidden" name="id" value={d.id} /><button className="btn btn-line btn-sm">Delete</button></form>}</li>)}</ul> : <div className="mt-4"><Empty>No documents yet.</Empty></div>}</section>
    </div>
  );
}
