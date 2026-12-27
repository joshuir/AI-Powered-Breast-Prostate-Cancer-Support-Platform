import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { ArrowRight, ChatCircleDots, ChatCircleText, FileImage, FilePdf, Warning } from "@phosphor-icons/react/dist/ssr";
import { db } from "@/db";
import { careAssignments } from "@/db/schema";
import { ApptLine, box, bytes, Empty, StatusTag, UrgencyTag } from "@/components/care";
import { Check, Field, Form, Submit } from "@/components/form";
import { day, dayTime, DoctorBox, DoctorTag } from "@/components/ui";
import { addFollowUp, addNote, finishFollowUp } from "@/app/care-actions";
import { PrintButton } from "@/components/print";
import { UploadForm } from "@/components/upload";
import { groupScans } from "@/lib/scans";
import { HEALTH_FIELDS, LIFESTYLE, type Health } from "@/content/records";
import { requireUser } from "@/server/auth/current";
import { record } from "@/server/care";
import { canOpenRecord } from "@/server/records";
export const metadata = { title: "Patient record" };

const age = (dob: string | null | undefined) => (dob ? Math.floor((Date.now() - Date.parse(dob)) / 31_557_600_000) : null);
const life = (h: Partial<Health> | null) => {
  if (!h) return [];
  const pick = (k: "smoking" | "alcohol" | "activity") => (LIFESTYLE[k] as readonly (readonly [string, string])[]).find(([v]) => v === h[k])?.[1];
  const bmi = h.heightCm && h.weightKg ? (Number(h.weightKg) / (Number(h.heightCm) / 100) ** 2).toFixed(1) : null;
  return [pick("smoking"), pick("alcohol"), pick("activity"), h.heightCm && `${h.heightCm} cm`, h.weightKg && `${h.weightKg} kg`, bmi && `BMI ${bmi}`].filter(Boolean) as string[];
};
const SECTIONS = [["summary", "Summary"], ["health", "Health profile"], ["checks", "Symptom checks"], ["documents", "Scans and documents"], ["consultations", "Consultations"], ["notes", "Notes"], ["follow-ups", "Follow-ups"]];

/** Everything a clinician needs about one patient, in one place. Opening it is logged and marks the record as seen. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser("records.view_assigned"), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await canOpenRecord(user, id))) notFound(); // refused attempts are logged
  const r = await record(id, { forPatient: false });
  if (!r.patient) notFound();
  const [mine] = await db.select().from(careAssignments).where(and(eq(careAssignments.patientId, id), eq(careAssignments.practitionerId, user.id), isNull(careAssignments.endedAt)));
  const seen = mine?.lastViewedAt ?? null;
  if (mine) await db.update(careAssignments).set({ lastViewedAt: new Date() }).where(eq(careAssignments.id, mine.id));
  const newer = (d: Date | null | undefined) => Boolean(d && (!seen || d > seen));
  const p = r.profile, h = r.health, years = age(p?.dateOfBirth), now = Date.now();
  const upcoming = r.appointments.filter((a) => a.status === "CONFIRMED" && +a.endsAt > now).reverse(), past = r.appointments.filter((a) => !upcoming.includes(a));
  const changes = [newer(p?.healthUpdatedAt) && "health profile", r.documents.some((d) => newer(d.createdAt) && d.uploadedBy === id) && "new documents", r.assessments.some((a) => newer(a.createdAt)) && "new symptom checks"].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <div id="summary" className="scroll-mt-24"><Link href="/clinic" className="link text-[15px]">Clinic</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1>{r.patient.name}</h1><p className="mt-1 text-lg text-soft">{[years !== null && `${years} years`, p?.sex && { female: "Female", male: "Male", intersex: "Intersex", not_said: "Sex not given" }[p.sex], p?.region].filter(Boolean).join(" · ") || "No details yet"}</p></div>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[15px]">{p?.dateOfBirth && <div><dt className="inline text-soft">Born </dt><dd className="inline font-semibold">{day(new Date(p.dateOfBirth))}</dd></div>}{p?.phone && <div><dt className="inline text-soft">Phone </dt><dd className="inline font-semibold"><a className="link" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a></dd></div>}<div><dt className="inline text-soft">Email </dt><dd className="inline font-semibold">{r.patient.email}</dd></div></dl></div>
      </div>
      {changes.length > 0 && seen && <p role="status" className="rounded-box bg-sky p-4 font-semibold">Changed since you last opened this record ({dayTime(seen)}): {changes.join(", ")}.</p>}
      <div className="flex flex-wrap items-center gap-3"><Link href={`/clinic/messages?with=${id}`} className="btn btn-line btn-sm"><ChatCircleDots className="size-5" aria-hidden />Send a message</Link><PrintButton>Print this record</PrintButton></div>
      {r.contact && (r.contact.emergencyName || r.contact.language || r.contact.reachBy) && <dl className="grid gap-4 rounded-box bg-paper p-5 ring-1 ring-line sm:grid-cols-3">{r.contact.emergencyName && <div><dt className="text-[15px] text-soft">Emergency contact</dt><dd className="font-semibold">{r.contact.emergencyName}{r.contact.emergencyRelation && `, ${r.contact.emergencyRelation}`}{r.contact.emergencyPhone && <a className="link block" href={`tel:${r.contact.emergencyPhone.replace(/[^\d+]/g, "")}`}>{r.contact.emergencyPhone}</a>}</dd></div>}{r.contact.language && <div><dt className="text-[15px] text-soft">Language</dt><dd className="font-semibold">{r.contact.language}</dd></div>}{r.contact.reachBy && <div><dt className="text-[15px] text-soft">Best way to reach them</dt><dd className="font-semibold">{r.contact.reachBy}</dd></div>}</dl>}
      {h?.allergies && <p className="flex gap-3 rounded-box bg-alert-tint p-4 text-alert"><Warning weight="fill" className="mt-0.5 size-5 shrink-0" aria-hidden /><span><strong>Allergies:</strong> {h.allergies}</span></p>}

      <nav aria-label="Record sections" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{SECTIONS.map(([a, t]) => <a key={a} href={`#${a}`} className="min-h-11 shrink-0 content-center rounded-full bg-paper px-4 font-semibold ring-1 ring-line hover:ring-deep">{t}</a>)}</nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Upcoming", upcoming.length], ["Symptom checks", r.assessments.length], ["Documents", r.documents.length], ["Open follow-ups", r.followUps.filter((f) => !f.doneAt).length]].map(([t, n]) => <div key={t} className="rounded-box bg-paper p-4 ring-1 ring-line"><p className="text-[15px] text-soft">{t}</p><p className="font-head text-2xl font-semibold">{n}</p></div>)}</div>

      <section id="health" className={`${box} scroll-mt-24`}><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-xl">Health profile</h2>{p?.healthUpdatedAt && <span className={`text-[15px] ${newer(p.healthUpdatedAt) ? "tag bg-sky text-ink" : "text-soft"}`}>Updated by the patient {dayTime(p.healthUpdatedAt)}</span>}</div>
        {h ? <><dl className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">{HEALTH_FIELDS.filter(([k]) => k !== "allergies").map(([k, label]) => <div key={k}><dt className="font-semibold">{label}</dt><dd className={`mt-1 whitespace-pre-line ${h[k] ? "" : "text-soft"}`}>{h[k] || "Not given"}</dd></div>)}</dl>
          {life(h).length > 0 && <p className="mt-5 flex flex-wrap gap-2">{life(h).map((x) => <span key={x} className="tag bg-mist text-ink">{x}</span>)}</p>}</>
          : <div className="mt-4"><Empty>The patient has not filled in a health profile yet.</Empty></div>}</section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section id="checks" className={`${box} scroll-mt-24`}><h2 className="text-xl">Symptom checks and AI reports</h2>{r.assessments.length ? <ul className="mt-4 divide-y divide-line">{r.assessments.map((a) => <li key={a.id}><Link href={`/clinic/assessments/${a.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{dayTime(a.createdAt)}</strong><span className="mt-1 flex flex-wrap gap-2"><UrgencyTag u={a.urgency} /><span className="tag bg-mist text-soft">{a.mode === "ai" ? "AI explanation" : "Fixed explanation"}</span>{a.reviewedAt ? <span className="tag bg-deep text-white">Reviewed</span> : <span className="tag bg-alert-tint text-alert">Needs review</span>}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>None yet.</Empty></div>}</section>
        <section id="consultations" className={`${box} scroll-mt-24`}><h2 className="text-xl">Consultations</h2>
          <h3 className="mt-4 font-semibold">Upcoming</h3>{upcoming.length ? <ul className="mt-2 divide-y divide-line">{upcoming.map((a) => <li key={a.id} className="py-3"><ApptLine a={a} who={r.names.get(a.practitionerId) ?? ""} />{a.reason && <p className="mt-1 text-[15px] text-soft">Reason: {a.reason}</p>}</li>)}</ul> : <p className="mt-1 text-soft">None booked.</p>}
          <h3 className="mt-5 font-semibold">Previous</h3>{past.length ? <ul className="mt-2 divide-y divide-line">{past.slice(0, 8).map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span>{dayTime(a.startsAt)} · {r.names.get(a.practitionerId)} · {a.mode === "VIRTUAL" ? "Online" : "In person"}{a.reason && <span className="block text-[15px] text-soft">Reason: {a.reason}</span>}</span><StatusTag s={a.status} /></li>)}</ul> : <p className="mt-1 text-soft">None yet.</p>}</section>
      </div>

      <section id="documents" className={`${box} scroll-mt-24`}><h2 className="text-xl">Scans and documents</h2>
        {r.documents.length ? <ul className="mt-4 grid gap-3 md:grid-cols-2">{groupScans(r.documents).map((d) => { const I = d.mime === "application/pdf" ? FilePdf : FileImage; return <li key={d.id}><Link href={`/clinic/documents/${d.id}`} className="group flex h-full items-start gap-3 rounded-ctl bg-mist p-4 hover:ring-1 hover:ring-deep"><I weight="duotone" className="size-8 shrink-0 text-brand" aria-hidden /><span className="min-w-0 flex-1"><strong className="block">{d.kind}{d.bodyPart ? `, ${d.bodyPart}` : ""}</strong><span className="text-[15px] text-soft">{d.studyDate ? `Done ${day(new Date(d.studyDate))} · ` : ""}{d.slices.length > 1 ? `${d.slices.length} slices · ` : ""}{bytes(d.slices.reduce((n, x) => n + x.size, 0))} · added {day(d.createdAt)} by {r.names.get(d.uploadedBy)}</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5">{newer(d.createdAt) && d.uploadedBy === id && <span className="tag bg-sky text-ink">New</span>}{d.reviews.length ? <span className="tag bg-deep text-white"><ChatCircleText weight="fill" className="size-4" aria-hidden />{d.reviews.length} review{d.reviews.length > 1 ? "s" : ""}</span> : <span className="tag bg-alert-tint text-alert">Not reviewed</span>}</span></span><ArrowRight className="arrow size-5 shrink-0" aria-hidden /></Link></li>; })}</ul> : <div className="mt-4"><Empty>No documents yet.</Empty></div>}
        <details className="mt-5"><summary className="link min-h-11 cursor-pointer content-center">Add a document to this record</summary>
          <div className="mt-3"><UploadForm patientId={id} /></div></details></section>

      <section id="notes" className={`${box} scroll-mt-24`}><h2 className="text-xl">Clinical notes</h2>
        <Form action={addNote} className="mt-4 space-y-4"><input type="hidden" name="patientId" value={id} /><Field label="New note" name="body" rows={4} /><Check name="shared">Show this note to the patient</Check><Submit className="btn btn-main btn-sm">Save note</Submit></Form>
        {r.notes.length > 0 && <div className="mt-6 space-y-4">{r.notes.map((n) => <DoctorBox key={n.id}><div className="flex flex-wrap items-center gap-2"><DoctorTag>{r.names.get(n.authorId)}, {dayTime(n.createdAt)}</DoctorTag><span className="tag bg-mist text-soft">{n.shared ? "Shared with patient" : "Care team only"}</span></div><p className="mt-3 whitespace-pre-line">{n.body}</p></DoctorBox>)}</div>}</section>

      <section id="follow-ups" className={`${box} scroll-mt-24`}><h2 className="text-xl">Follow-ups</h2>
        <Form action={addFollowUp} className="mt-4 grid gap-4 sm:grid-cols-2"><input type="hidden" name="patientId" value={id} /><Field label="What needs to happen" name="title" /><Field label="Due" name="dueOn" type="date" min={new Date().toISOString().slice(0, 10)} /><div className="sm:col-span-2"><Field label="Details (optional)" name="detail" /></div><div><Submit className="btn btn-main btn-sm">Add follow-up</Submit></div></Form>
        {r.followUps.length > 0 && <ul className="mt-6 divide-y divide-line">{r.followUps.map((f) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong className={`block ${f.doneAt ? "text-soft line-through" : ""}`}>{f.title}</strong><span className="text-[15px] text-soft">Due {day(new Date(f.dueOn))}{f.doneAt ? ` · done ${day(f.doneAt)}` : ""}</span></span>{!f.doneAt && <form action={finishFollowUp}><input type="hidden" name="id" value={f.id} /><button className="btn btn-line btn-sm">Done</button></form>}</li>)}</ul>}</section>
    </div>
  );
}
