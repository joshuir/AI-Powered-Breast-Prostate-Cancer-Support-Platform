import Link from "next/link";
import { HEALTH_FIELDS } from "@/content/records";
import { ArrowRight, CalendarCheck, FileText, Stethoscope, Bell } from "@phosphor-icons/react/dist/ssr";
import { accountsOpen } from "@/db";
import { ApptLine, box, Empty, Stat, UrgencyTag } from "@/components/care";
import { day, DoctorBox, DoctorTag } from "@/components/ui";
import { finishFollowUp, endCare } from "@/app/care-actions";
import { record, unread } from "@/server/care";
import type { User } from "@/server/auth/service";

export async function PatientHome({ user }: { user: User }) {
  const first = user.name.split(" ")[0];
  if (!accountsOpen) return <div className="space-y-6"><h1>Hello, {first}</h1><section className={box}><p>Your care tools need the database, which is not connected on this test version yet.</p></section></div>;
  const [r, n] = await Promise.all([record(user.id, { forPatient: true }), unread(user.id)]);
  const now = Date.now();
  const next = r.appointments.filter((a) => a.status === "CONFIRMED" && a.startsAt.getTime() > now - 3_600_000).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const open = r.followUps.filter((f) => !f.doneAt);
  const latest = r.assessments[0];
  const filled = HEALTH_FIELDS.filter(([k]) => r.health?.[k]).length;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Hello, {first}</h1><p className="mt-1 text-soft">Your care in one place.</p></div><div className="flex flex-wrap gap-3"><Link href="/assessment" className="btn btn-main">New symptom check</Link><Link href="/specialists" className="btn btn-line">Book an appointment</Link></div></div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Upcoming appointments" value={next.length} href="/account/appointments" />
        <Stat label="Symptom checks" value={r.assessments.length} href="/account/assessments" />
        <Stat label="Documents" value={r.documents.length} href="/account/documents" />
        <Stat label="Unread notifications" value={n} href="/account/notifications" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className={box}><h2 className="flex items-center gap-2 text-xl"><CalendarCheck weight="duotone" className="size-6 text-brand" aria-hidden />Next appointment</h2>
          <div className="mt-4">{next[0] ? <ApptLine a={next[0]} who={r.names.get(next[0].practitionerId) ?? "your clinician"} href="/account/appointments" /> : <Empty>No upcoming appointments. <Link className="link" href="/specialists">Find a specialist</Link></Empty>}</div></section>

        <section className={box}><h2 className="flex items-center gap-2 text-xl"><FileText weight="duotone" className="size-6 text-brand" aria-hidden />Latest symptom check</h2>
          <div className="mt-4">{latest ? <Link href={`/account/assessments/${latest.id}`} className="group flex items-center justify-between gap-3"><span><span className="block font-semibold">{day(latest.createdAt)}</span><span className="mt-1 flex flex-wrap items-center gap-2"><UrgencyTag u={latest.urgency} />{latest.reviewedAt ? <span className="tag bg-deep text-white">Reviewed by a doctor</span> : <span className="tag bg-mist text-soft">Not reviewed yet</span>}</span></span><ArrowRight className="arrow size-5 shrink-0" aria-hidden /></Link> : <Empty>No symptom checks yet.</Empty>}</div></section>
      </div>

      {filled < HEALTH_FIELDS.length && <section className="flex flex-wrap items-center justify-between gap-4 rounded-box border-[1.5px] border-deep bg-paper p-6"><div><h2 className="text-xl">{filled ? "Finish your health profile" : "Add your health profile"}</h2><p className="mt-1 max-w-[56ch] text-soft">Your medicines, allergies, history and recent results help your doctor assess you accurately. {filled} of {HEALTH_FIELDS.length} sections filled.</p></div><Link href="/account/profile#health" className="btn btn-main">{filled ? "Continue" : "Start"}</Link></section>}
      <section className={box}><h2 className="text-xl">Follow-ups from your care team</h2>
        {open.length ? <ul className="mt-4 divide-y divide-line">{open.map((f) => <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong className="block">{f.title}</strong><span className="text-[15px] text-soft">Due {day(new Date(f.dueOn))}{f.detail && `. ${f.detail}`}</span></span><form action={finishFollowUp}><input type="hidden" name="id" value={f.id} /><button className="btn btn-line btn-sm">Mark as done</button></form></li>)}</ul> : <div className="mt-4"><Empty>Nothing to do right now.</Empty></div>}</section>

      <section className={box}><h2 className="flex items-center gap-2 text-xl"><Stethoscope weight="duotone" className="size-6 text-brand" aria-hidden />My care team</h2>
        {r.care.length ? <ul className="mt-4 divide-y divide-line">{r.care.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong className="block">{r.names.get(c.practitionerId)}</strong><span className="text-[15px] text-soft">{c.profession ?? "Clinician"} · {c.specialty} · since {day(c.startedAt)}</span></span><details><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Stop sharing</summary><form action={endCare} className="mt-2"><input type="hidden" name="id" value={c.id} /><p className="max-w-[36ch] text-[15px]">They will no longer see your record. Your appointments stay booked.</p><button className="btn btn-line btn-sm mt-2">Stop sharing my record</button></form></details></li>)}</ul>
          : <div className="mt-4"><Empty>No clinician can see your record yet. When you book, you can choose to share it with your specialist.</Empty></div>}</section>

      {r.notes.length > 0 && <section className={box}><h2 className="text-xl">Notes from your doctors</h2><div className="mt-4 space-y-4">{r.notes.map((x) => <DoctorBox key={x.id}><DoctorTag>{r.names.get(x.authorId)}, {day(x.createdAt)}</DoctorTag><p className="mt-3 whitespace-pre-line">{x.body}</p></DoctorBox>)}</div></section>}

      <p className="flex items-center gap-2 text-[15px] text-soft"><Bell className="size-4" aria-hidden /><Link className="link" href="/account/profile">Profile, security and your information</Link></p>
    </div>
  );
}
