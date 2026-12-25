import Link from "next/link";
import { notFound } from "next/navigation";
import { box } from "@/components/care";
import { DocumentFacts, DocumentFile, Reviews } from "@/components/document-view";
import { requireUser } from "@/server/auth/current";
import { readDocument } from "@/server/care";
export const metadata = { title: "Document" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser(), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id) || user.role !== "PATIENT") notFound();
  const d = await readDocument(id, user);
  if (!d) notFound();
  return (
    <div className="space-y-6"><div><Link href="/account/documents" className="link text-[15px]">Documents</Link><h1 className="mt-2">{d.doc.kind}</h1></div>
      <section className={box}><DocumentFacts d={d} /></section>
      <section className={box}><DocumentFile d={d} /></section>
      <section className={box}><h2 className="mb-4 text-xl">Feedback from your doctors</h2>{d.reviews.length ? <Reviews d={d} /> : <p className="text-soft">No feedback yet. You will get a notification when a doctor reviews it. Only clinicians you share your record with can see it.</p>}</section>
    </div>
  );
}
