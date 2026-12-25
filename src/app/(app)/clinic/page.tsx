import Link from "next/link";
import { ArrowRight, Warning } from "@phosphor-icons/react/dist/ssr";
import { accountsOpen } from "@/db";
import { ApptLine, box, Empty, Stat, UrgencyTag } from "@/components/care";
import { day, dayTime } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
import { clinic } from "@/server/care";
export const metadata = { title: "Clinic" };
export default async function Page() {
  const { user } = await requireUser("records.view_assigned");
  if (!accountsOpen) return <div className="space-y-6"><h1>Clinic</h1><section className={box}>The clinic needs the database, which is not connected on this test version yet.</section></div>;
  const c = await clinic(user), names = new Map(c.patients.map((p) => [p.patientId, p.name]));
  const today = new Date().toISOString().slice(0, 10), todays = c.upcoming.filter((u) => u.a.startsAt.toISOString().slice(0, 10) === today);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Clinic</h1><p className="mt-1 text-soft">Your patients, appointments and reviews.</p></div><div className="flex flex-wrap gap-3"><Link href="/clinic/schedule" className="btn btn-line">Schedule</Link><Link href="/clinic/profile" className="btn btn-line">Public profile</Link></div></div>
      {!c.reg && <p className="flex gap-3 rounded-box bg-alert-tint p-5"><Warning weight="fill" className="mt-0.5 size-6 shrink-0 text-alert" aria-hidden /><span>Add your professional registration on <Link className="link" href="/account">My account</Link>. Patients cannot be assigned to you, and you cannot open records, until a clinical administrator confirms it.</span></p>}
      {c.reg && !c.verified && <p className="rounded-box bg-sky p-5">Your registration is waiting for a clinical administrator to confirm it. Until then, patient records stay closed to you.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Today" value={todays.length} href="/clinic/schedule" /><Stat label="Next 14 days" value={c.upcoming.length} href="/clinic/schedule" /><Stat label="My patients" value={c.patients.length} /><Stat label="Waiting for review" value={c.toReview.length} /></div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className={box}><h2 className="text-xl">Coming up</h2>{c.upcoming.length ? <ul className="mt-4 divide-y divide-line">{c.upcoming.slice(0, 8).map(({ a, patient }) => <li key={a.id} className="py-3"><ApptLine a={a} who={patient} href={c.verified && names.has(a.patientId) ? `/clinic/patients/${a.patientId}` : undefined} /></li>)}</ul> : <div className="mt-4"><Empty>No appointments in the next two weeks. Set your opening hours on the <Link className="link" href="/clinic/schedule">schedule</Link>.</Empty></div>}</section>
        <section className={box}><h2 className="text-xl">Symptom checks to review</h2>{c.toReview.length ? <ul className="mt-4 divide-y divide-line">{c.toReview.slice(0, 8).map((r) => <li key={r.id}><Link href={`/clinic/assessments/${r.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{names.get(r.patientId)}</strong><span className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-soft"><UrgencyTag u={r.urgency} />{dayTime(r.createdAt)}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>Nothing waiting.</Empty></div>}</section>
      </div>
      <section className={box}><h2 className="text-xl">My patients</h2>{c.patients.length ? <ul className="mt-4 divide-y divide-line">{c.patients.map((p) => { const fu = c.due.filter((f) => f.patientId === p.patientId).length; return <li key={p.patientId}>{c.verified ? <Link href={`/clinic/patients/${p.patientId}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{p.name}</strong><span className="text-[15px] text-soft">{p.specialty} · since {day(p.since)}{fu ? ` · ${fu} follow-up${fu > 1 ? "s" : ""} due` : ""}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link> : <span className="block py-3">{p.name}</span>}</li>; })}</ul> : <div className="mt-4"><Empty>No patients yet. Patients appear here when a coordinator assigns them, or when they share their record while booking with you.</Empty></div>}</section>
    </div>
  );
}
