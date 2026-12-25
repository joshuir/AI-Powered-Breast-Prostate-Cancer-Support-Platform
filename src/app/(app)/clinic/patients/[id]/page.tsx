import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { ApptLine, box, bytes, Empty, UrgencyTag } from "@/components/care";
import { Check, Field, Form, Submit } from "@/components/form";
import { day, dayTime, DoctorBox, DoctorTag } from "@/components/ui";
import { addFollowUp, addNote, finishFollowUp, uploadDocument } from "@/app/care-actions";
import { DOC_KINDS } from "@/content/records";
import { requireUser } from "@/server/auth/current";
import { record } from "@/server/care";
import { canOpenRecord } from "@/server/records";
export const metadata = { title: "Patient record" };

const age = (dob: string | null | undefined) => (dob ? Math.floor((Date.now() - Date.parse(dob)) / 31_557_600_000) : null);
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser("records.view_assigned"), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await canOpenRecord(user, id))) notFound(); // refused attempts are logged
  const r = await record(id, { forPatient: false });
  if (!r.patient) notFound();
  const p = r.profile, years = age(p?.dateOfBirth);
  return (
    <div className="space-y-6">
      <div><Link href="/clinic" className="link text-[15px]">Clinic</Link><h1 className="mt-2">{r.patient.name}</h1><p className="mt-1 text-soft">{[years !== null && `${years} years`, p?.sex && { female: "female", male: "male", intersex: "intersex", not_said: "sex not given" }[p.sex], p?.region, p?.phone].filter(Boolean).join(" · ") || "No health profile yet"}</p></div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className={box}><h2 className="text-xl">Symptom checks</h2>{r.assessments.length ? <ul className="mt-4 divide-y divide-line">{r.assessments.map((a) => <li key={a.id}><Link href={`/clinic/assessments/${a.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{dayTime(a.createdAt)}</strong><span className="mt-1 flex flex-wrap gap-2"><UrgencyTag u={a.urgency} />{a.reviewedAt ? <span className="tag bg-deep text-white">Reviewed</span> : <span className="tag bg-alert-tint text-alert">Needs review</span>}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>None yet.</Empty></div>}</section>
        <section className={box}><h2 className="text-xl">Appointments</h2>{r.appointments.length ? <ul className="mt-4 divide-y divide-line">{r.appointments.slice(0, 6).map((a) => <li key={a.id} className="py-3"><ApptLine a={a} who={r.names.get(a.practitionerId) ?? ""} />{a.reason && <p className="mt-1 text-[15px] text-soft">Reason: {a.reason}</p>}</li>)}</ul> : <div className="mt-4"><Empty>None yet.</Empty></div>}</section>
      </div>

      <section className={box}><h2 className="text-xl">Clinical notes</h2>
        <Form action={addNote} className="mt-4 space-y-4"><input type="hidden" name="patientId" value={id} /><Field label="New note" name="body" rows={4} /><Check name="shared">Show this note to the patient</Check><Submit className="btn btn-main btn-sm">Save note</Submit></Form>
        {r.notes.length > 0 && <div className="mt-6 space-y-4">{r.notes.map((n) => <DoctorBox key={n.id}><div className="flex flex-wrap items-center gap-2"><DoctorTag>{r.names.get(n.authorId)}, {dayTime(n.createdAt)}</DoctorTag><span className="tag bg-mist text-soft">{n.shared ? "Shared with patient" : "Care team only"}</span></div><p className="mt-3 whitespace-pre-line">{n.body}</p></DoctorBox>)}</div>}</section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className={box}><h2 className="text-xl">Follow-ups</h2>
          <Form action={addFollowUp} className="mt-4 grid gap-4 sm:grid-cols-2"><input type="hidden" name="patientId" value={id} /><Field label="What needs to happen" name="title" /><Field label="Due" name="dueOn" type="date" min={new Date().toISOString().slice(0, 10)} /><div className="sm:col-span-2"><Field label="Details (optional)" name="detail" /></div><div><Submit className="btn btn-main btn-sm">Add follow-up</Submit></div></Form>
          {r.followUps.length > 0 && <ul className="mt-6 divide-y divide-line">{r.followUps.map((f) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong className={`block ${f.doneAt ? "text-soft line-through" : ""}`}>{f.title}</strong><span className="text-[15px] text-soft">Due {day(new Date(f.dueOn))}{f.doneAt ? ` · done ${day(f.doneAt)}` : ""}</span></span>{!f.doneAt && <form action={finishFollowUp}><input type="hidden" name="id" value={f.id} /><button className="btn btn-line btn-sm">Done</button></form>}</li>)}</ul>}</section>
        <section className={box}><h2 className="text-xl">Documents</h2>
          <Form action={uploadDocument} className="mt-4 grid gap-4"><input type="hidden" name="patientId" value={id} /><Field label="What is it?" name="kind" options={[...DOC_KINDS]} /><Field label="File" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm" /><Submit className="btn btn-main btn-sm justify-self-start">Upload</Submit></Form>
          {r.documents.length > 0 && <ul className="mt-6 divide-y divide-line">{r.documents.map((d) => <li key={d.id} className="py-3"><a className="link break-all" href={`/account/documents/${d.id}`}>{d.name}</a><span className="block text-[15px] text-soft">{d.kind} · {bytes(d.size)} · {day(d.createdAt)} · by {r.names.get(d.uploadedBy)}</span></li>)}</ul>}</section>
      </div>
    </div>
  );
}
