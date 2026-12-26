import Link from "next/link";
import { box, Empty } from "@/components/care";
import { dayTime } from "@/components/ui";
import { readAll } from "@/app/care-actions";
import { dataOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { ReminderForm } from "@/components/reminder-form";
import { REMINDER_DEFAULT } from "@/content/reminders";
import { mailReady } from "@/server/mail";
import { prefsOf } from "@/server/reminders";
import { myNotifications } from "@/server/care";
export const metadata = { title: "Notifications" };
export default async function Page() {
  const { user } = await requireUser();
  const [list, prefs] = dataOpen ? await Promise.all([myNotifications(user.id), prefsOf(user.id)]) : [[], REMINDER_DEFAULT];
  const unread = list.filter((n) => !n.readAt).length;
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><h1>Notifications</h1>{unread > 0 && <form action={readAll}><button className="btn btn-line btn-sm">Mark all as read</button></form>}</div>
      <section className={box}>{list.length ? <ul className="divide-y divide-line">{list.map((n) => <li key={n.id} className="flex gap-4 py-4">{!n.readAt && <span aria-label="Unread" className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" />}<div className={n.readAt ? "pl-6" : ""}><strong className="block">{n.title}</strong><p className="text-soft">{n.body}</p><p className="mt-1 text-[14px] text-soft">{dayTime(n.createdAt)}{n.url && <> · <Link className="link" href={n.url}>Open</Link></>}</p></div></li>)}</ul> : <Empty>No notifications yet.</Empty>}</section>
      <ReminderForm prefs={prefs} email={user.email} demo={user.demo} mail={mailReady()} />
    </div>
  );
}
