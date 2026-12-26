import Link from "next/link";
import { eq } from "drizzle-orm";
import { dataOpen, db } from "@/db";
import { availability } from "@/db/schema";
import { box } from "@/components/care";
import { Form, Submit } from "@/components/form";
import { saveHours } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Availability" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export default async function Page() {
  const { user } = await requireUser("records.view_assigned");
  if (!dataOpen) return <div className="space-y-6"><h1>Availability</h1><section className={box}>Needs the database, which is not connected on this test version yet.</section></div>;
  const hours = await db.select().from(availability).where(eq(availability.practitionerId, user.id));
  const sel = "input !min-h-11 py-0";
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><h1>Availability</h1><Link href="/clinic/schedule" className="btn btn-line btn-sm">See my schedule</Link></div>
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
    </div>
  );
}
