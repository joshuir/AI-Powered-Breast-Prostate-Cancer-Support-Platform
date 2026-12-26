import { box } from "./care";
import { Form, Submit } from "./form";
import { saveReminders } from "@/app/care-actions";
import { REMINDER_TIMES, type ReminderPrefs } from "@/content/reminders";

const tick = "flex min-h-11 cursor-pointer items-center gap-3";
/** Each person chooses when and how they are reminded about appointments. */
export function ReminderForm({ prefs, email, demo, mail }: { prefs: ReminderPrefs; email: string; demo: boolean; mail: boolean }) {
  return (
    <section id="reminders" className={`${box} scroll-mt-24`}><h2 className="text-xl">Appointment reminders</h2>
      <p className="mb-5 mt-2 max-w-[62ch] text-soft">Choose when to be told that an appointment is coming up. A change also applies to appointments already booked.</p>
      <Form action={saveReminders} className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <fieldset><legend className="mb-2 font-semibold">Before the appointment</legend>{REMINDER_TIMES.map(([m, t]) => <label key={m} className={tick}><input type="checkbox" name={`m-${m}`} defaultChecked={prefs.minutes.includes(m)} className="size-5 accent-brand" />{t}</label>)}</fieldset>
          <fieldset><legend className="mb-2 font-semibold">How to tell me</legend><label className={tick}><input type="checkbox" name="inApp" defaultChecked={prefs.inApp} className="size-5 accent-brand" />On this site</label><label className={tick}><input type="checkbox" name="email" defaultChecked={prefs.email} className="size-5 accent-brand" /><span>By email</span></label>
            <p className="mt-1 break-words text-[15px] text-soft">{demo ? "Demo accounts have a made-up address, so no email is sent." : mail ? `Emails go to ${email}. They never include medical details.` : "Email is not connected on this test version yet. Reminders on this site work."}</p></fieldset>
        </div>
        <Submit>Save reminders</Submit>
      </Form></section>
  );
}
