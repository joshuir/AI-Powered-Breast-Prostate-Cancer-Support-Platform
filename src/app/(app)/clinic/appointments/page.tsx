import Link from "next/link";
import { CalendarBlank } from "@phosphor-icons/react/dist/ssr";
import { dataOpen } from "@/db";
import { ApptLine, box, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { day, dayTime } from "@/components/ui";
import { cancelAppointment, moveAppointment, updateAppointment } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
import { openSlots } from "@/server/booking";
import { appointmentsFor, clinic } from "@/server/care";
export const metadata = { title: "Patient appointments" };
const slotName = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
const item = "scroll-mt-24 py-5 target:rounded-ctl target:bg-mist target:px-4 target:ring-[1.5px] target:ring-brand";

export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { user } = await requireUser("records.view_assigned"), sp = (await searchParams).show;
  if (!dataOpen) return <div className="space-y-6"><h1>Appointments</h1><section className={box}>Needs the database, which is not connected on this test version yet.</section></div>;
  const show = sp === "completed" || sp === "cancelled" ? sp : "upcoming", now = Date.now();
  const [all, slots, c] = await Promise.all([appointmentsFor(user), openSlots(user.id), clinic(user)]);
  const mine = all.filter((a) => a.practitionerId === user.id), mayOpen = new Set(c.verified ? c.patients.map((p) => p.patientId) : []);
  const confirmed = mine.filter((a) => a.status === "CONFIRMED").reverse(), toClose = confirmed.filter((a) => +a.endsAt < now), upcoming = confirmed.filter((a) => +a.endsAt >= now);
  const completed = mine.filter((a) => a.status === "COMPLETED"), cancelled = mine.filter((a) => a.status === "CANCELLED" || a.status === "MISSED");
  const tabs = [["upcoming", "Upcoming", upcoming.length + toClose.length], ["completed", "Completed", completed.length], ["cancelled", "Cancelled or missed", cancelled.length]] as const;
  const Record = ({ id, name }: { id: string; name: string }) => mayOpen.has(id) ? <Link href={`/clinic/patients/${id}`} className="link inline-flex min-h-11 items-center text-[15px]">Open {name}&apos;s record</Link> : <span className="text-[15px] text-soft">This patient has not shared their record with you.</span>;
  const times = (mode: "VIRTUAL" | "IN_PERSON") => slots.filter((s) => s.modes.includes(mode)).slice(0, 80).map((s) => [s.start, slotName.format(new Date(s.start))] as [string, string]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Appointments</h1><p className="mt-1 text-soft">Bookings patients have made with you.</p></div><Link href="/clinic/schedule" className="btn btn-line btn-sm"><CalendarBlank className="size-5" aria-hidden />Calendar</Link></div>
      <nav aria-label="Appointments by status" className="flex flex-wrap gap-2">{tabs.map(([k, t, n]) => <Link key={k} href={`/clinic/appointments?show=${k}`} aria-current={k === show ? "page" : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${k === show ? "bg-deep text-white" : "bg-paper ring-1 ring-line hover:ring-deep"}`}>{t}<span className={k === show ? "text-white/75" : "text-soft"}>{n}</span></Link>)}</nav>

      {show === "upcoming" && toClose.length > 0 && <section className={`${box} border-[1.5px] border-deep`}><h2 className="text-xl">Did these go ahead?</h2><p className="mt-1 text-soft">These visits have ended. Record what happened.</p><ul className="mt-2 divide-y divide-line">{toClose.map((a) => <li key={a.id} id={`a-${a.id}`} className={item}><ApptLine a={a} who={a.patient} staff /><div className="mt-3 flex flex-wrap gap-3">{([["COMPLETED", "Completed", "btn-main"], ["MISSED", "Did not attend", "btn-line"]] as const).map(([s, t, b]) => <Form key={s} action={updateAppointment} className="contents"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="videoLink" value={a.videoLink} /><input type="hidden" name="location" value={a.location} /><Submit className={`btn ${b} btn-sm`}>{t}<span className="sr-only">: {a.patient}</span></Submit></Form>)}</div></li>)}</ul></section>}

      {show === "upcoming" && <section className={box}><h2 className="text-xl">Upcoming</h2>
        {upcoming.length ? <ul className="mt-2 divide-y divide-line">{upcoming.map((a) => { const free = times(a.mode); return <li key={a.id} id={`a-${a.id}`} className={item}><ApptLine a={a} who={a.patient} staff />{a.reason && <p className="mt-1 text-[15px] text-soft">Reason: {a.reason}</p>}<Record id={a.patientId} name={a.patient} />
          <details><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Manage<span className="sr-only"> {a.patient}, {dayTime(a.startsAt)}</span></summary>
            <div className="grid gap-8 pt-3 lg:grid-cols-3">
              <Form action={updateAppointment} className="grid content-start gap-3"><h3 className="text-base">Details</h3><input type="hidden" name="id" value={a.id} /><Field label="Status" name="status" options={[["CONFIRMED", "Confirmed"], ["COMPLETED", "Completed"], ["MISSED", "Patient did not attend"]]} defaultValue={a.status} />{a.mode === "VIRTUAL" ? <><Field label="Another video link (optional)" name="videoLink" type="url" placeholder="https://" defaultValue={a.videoLink} /><input type="hidden" name="location" value="" /></> : <><Field label="Location" name="location" defaultValue={a.location} /><input type="hidden" name="videoLink" value="" /></>}<Submit className="btn btn-main btn-sm justify-self-start">Save</Submit></Form>
              <Form action={moveAppointment} className="grid content-start gap-3"><h3 className="text-base">Move</h3><input type="hidden" name="id" value={a.id} />{free.length ? <><Field label="New time" name="start" options={free} /><Submit className="btn btn-line btn-sm justify-self-start">Move appointment</Submit><p className="text-[15px] text-soft">The patient is told straight away.</p></> : <p className="text-[15px] text-soft">You have no other open times. Add some under <Link className="link" href="/clinic/availability">Availability</Link>.</p>}</Form>
              <Form action={cancelAppointment} className="grid content-start gap-3"><h3 className="text-base">Cancel</h3><input type="hidden" name="id" value={a.id} /><Field label="Reason for cancelling" name="why" /><Submit className="btn btn-line btn-sm justify-self-start">Cancel appointment</Submit><p className="text-[15px] text-soft">The patient is told and asked to book again.</p></Form>
            </div></details></li>; })}</ul>
          : <div className="mt-4"><Empty>No upcoming appointments. Patients can book the times on your <Link className="link" href="/clinic/availability">availability</Link> page once your profile is published.</Empty></div>}</section>}

      {show !== "upcoming" && (() => { const list = show === "completed" ? completed : cancelled; return <section className={box}><h2 className="text-xl">{show === "completed" ? "Completed" : "Cancelled or missed"}</h2>{list.length ? <ul className="mt-2 divide-y divide-line">{list.slice(0, 100).map((a) => <li key={a.id} id={`a-${a.id}`} className={item}><ApptLine a={a} who={a.patient} staff />{a.reason && <p className="mt-1 text-[15px] text-soft">Reason for visit: {a.reason}</p>}{a.status === "CANCELLED" && <p className="mt-1 text-[15px] text-soft">Cancelled {a.cancelledBy === user.id ? "by you" : "by the patient"}{a.cancelReason ? `: ${a.cancelReason}` : ""}. Booked {day(a.createdAt)}.</p>}{a.status === "COMPLETED" && <Record id={a.patientId} name={a.patient} />}</li>)}</ul> : <div className="mt-4"><Empty>None yet.</Empty></div>}</section>; })()}
    </div>
  );
}
