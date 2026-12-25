import { eq } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { availability } from "@/db/schema";
import { ApptLine, box, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { cancelAppointment, saveHours, updateAppointment } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
import { appointmentsFor } from "@/server/care";
export const metadata = { title: "Schedule" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export default async function Page() {
  const { user } = await requireUser("records.view_assigned");
  if (!accountsOpen) return <div className="space-y-6"><h1>Schedule</h1><section className={box}>Needs the database, which is not connected on this test version yet.</section></div>;
  const [hours, appts] = await Promise.all([db.select().from(availability).where(eq(availability.practitionerId, user.id)), appointmentsFor(user)]);
  const mine = appts.filter((a) => a.practitionerId === user.id), now = Date.now();
  const upcoming = mine.filter((a) => a.status === "CONFIRMED" && a.endsAt.getTime() > now - 6 * 3_600_000).reverse(), past = mine.filter((a) => !upcoming.includes(a)).slice(0, 20);
  const sel = "input !min-h-11 py-0";
  return (
    <div className="space-y-6"><h1>Schedule</h1>
      <section className={box}><h2 className="text-xl">Weekly opening hours</h2><p className="mb-5 mt-2 max-w-[62ch] text-soft">Patients can book these times up to four weeks ahead, from two hours from now. Times are Accra time (GMT). Changing hours never cancels existing bookings.</p>
        <Form action={saveHours} className="space-y-3">
          <div className="overflow-x-auto"><table className="data min-w-[640px]"><thead><tr><th scope="col">Day</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Each slot</th><th scope="col">Type</th></tr></thead><tbody>
            {DAYS.map((d, i) => { const h = hours.find((x) => x.weekday === i); return <tr key={d}>
              <td><label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" name={`on-${i}`} defaultChecked={Boolean(h)} className="size-5 accent-brand" />{d}</label></td>
              <td><input aria-label={`${d} from`} type="time" name={`start-${i}`} step={900} defaultValue={h ? hhmm(h.startMin) : "09:00"} className={sel} /></td>
              <td><input aria-label={`${d} to`} type="time" name={`end-${i}`} step={900} defaultValue={h ? hhmm(h.endMin) : "13:00"} className={sel} /></td>
              <td><select aria-label={`${d} slot length`} name={`slot-${i}`} defaultValue={h?.slotMin ?? 30} className={sel}>{[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></td>
              <td><select aria-label={`${d} appointment type`} name={`mode-${i}`} defaultValue={h?.mode ?? "BOTH"} className={sel}><option value="BOTH">Online and in person</option><option value="VIRTUAL">Online only</option><option value="IN_PERSON">In person only</option></select></td></tr>; })}
          </tbody></table></div>
          <Submit>Save opening hours</Submit>
        </Form></section>

      <section className={box}><h2 className="text-xl">Upcoming appointments</h2>
        {upcoming.length ? <ul className="mt-4 divide-y divide-line">{upcoming.map((a) => <li key={a.id} className="py-4"><ApptLine a={a} who={a.patient} />{a.reason && <p className="mt-1 text-[15px] text-soft">Reason: {a.reason}</p>}
          <details className="mt-2"><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Update</summary>
            <div className="grid gap-6 pt-3 lg:grid-cols-2"><Form action={updateAppointment} className="grid gap-3"><input type="hidden" name="id" value={a.id} /><Field label="Status" name="status" options={[["CONFIRMED", "Confirmed"], ["COMPLETED", "Completed"], ["MISSED", "Patient did not attend"]]} defaultValue={a.status} />{a.mode === "VIRTUAL" ? <><Field label="Video call link" name="videoLink" type="url" placeholder="https://" defaultValue={a.videoLink} /><input type="hidden" name="location" value="" /></> : <><Field label="Location" name="location" defaultValue={a.location} /><input type="hidden" name="videoLink" value="" /></>}<Submit className="btn btn-main btn-sm justify-self-start">Save</Submit></Form>
              <Form action={cancelAppointment} className="grid content-start gap-3"><input type="hidden" name="id" value={a.id} /><Field label="Reason for cancelling" name="why" hint="The patient is told and asked to book again." /><Submit className="btn btn-line btn-sm justify-self-start">Cancel appointment</Submit></Form></div></details></li>)}</ul>
          : <div className="mt-4"><Empty>No upcoming appointments.</Empty></div>}</section>
      {past.length > 0 && <section className={box}><h2 className="text-xl">Recent</h2><ul className="mt-4 divide-y divide-line">{past.map((a) => <li key={a.id} className="py-3"><ApptLine a={a} who={a.patient} /></li>)}</ul></section>}
    </div>
  );
}
