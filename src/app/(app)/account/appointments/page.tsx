import Link from "next/link";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { dataOpen } from "@/db";
import { ApptLine, box, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { cancelAppointment } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
import { leadList, REMINDER_DEFAULT } from "@/content/reminders";
import { prefsOf } from "@/server/reminders";
import { appointmentsFor } from "@/server/care";
export const metadata = { title: "My appointments" };
export default async function Page({ searchParams }: { searchParams: Promise<{ booked?: string }> }) {
  const { user } = await requireUser(), { booked } = await searchParams;
  const all = dataOpen && user.role === "PATIENT" ? await appointmentsFor(user) : [];
  const prefs = dataOpen ? await prefsOf(user.id) : REMINDER_DEFAULT;
  const now = Date.now(), upcoming = all.filter((a) => a.status === "CONFIRMED" && a.startsAt.getTime() > now).reverse(), past = all.filter((a) => !(a.status === "CONFIRMED" && a.startsAt.getTime() > now));
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><h1>Appointments</h1><Link href="/specialists" className="btn btn-main">Book an appointment</Link></div>
      {booked && all.some((a) => a.id === booked) && <p role="status" className="flex items-center gap-2 rounded-box bg-sky px-5 py-4 font-semibold"><CheckCircle weight="fill" className="size-6" aria-hidden />Booked. We sent you a confirmation, and you will be reminded {prefs.minutes.length ? `${leadList(prefs.minutes)} before` : "only if you turn reminders on"}.</p>}
      <section className={box}><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-xl">Upcoming</h2><Link href="/account/notifications#reminders" className="link inline-flex min-h-11 items-center text-[15px]">{prefs.minutes.length ? `Reminders: ${leadList(prefs.minutes)} before` : "Reminders are off"}</Link></div>
        {upcoming.length ? <ul className="mt-4 divide-y divide-line">{upcoming.map((a) => <li key={a.id} className="py-4"><ApptLine a={a} who={a.practitioner} />{a.reason && <p className="mt-2 text-[15px] text-soft">Your reason: {a.reason}</p>}
          <div className="mt-3 flex flex-wrap gap-3"><Link href={`/specialists/${a.practitionerId}?replaces=${a.id}`} className="btn btn-line btn-sm">Change time</Link>
            <details className="w-full"><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Cancel this appointment</summary><Form action={cancelAppointment} className="mt-2 grid max-w-md gap-3"><input type="hidden" name="id" value={a.id} /><Field label="Reason (optional)" name="why" /><Submit className="btn btn-line btn-sm justify-self-start">Cancel appointment</Submit></Form></details></div></li>)}</ul>
          : <div className="mt-4"><Empty>No upcoming appointments.</Empty></div>}</section>
      {past.length > 0 && <section className={box}><h2 className="text-xl">Appointment history</h2><ul className="mt-4 divide-y divide-line">{past.map((a) => <li key={a.id} className="py-4"><ApptLine a={a} who={a.practitioner} /></li>)}</ul></section>}
    </div>
  );
}
