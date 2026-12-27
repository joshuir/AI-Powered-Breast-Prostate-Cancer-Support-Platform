import Link from "next/link";
import { after } from "next/server";
import { Logo } from "@/components/ui";
import { AppNav } from "@/components/appnav";
import { Avatar } from "@/components/avatar";
import { ReminderWatch } from "@/components/reminder-watch";
import { QuickSearch } from "@/components/search";
import { signOut } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { accountsOpen, dataOpen } from "@/db";
import { unread } from "@/server/care";
import { unreadMessages } from "@/server/messages";
import { AssistantButton } from "@/components/assistant";
import { undoClose } from "@/app/account-actions";
import { day } from "@/components/ui";
import { photosOf } from "@/server/photos";
import { sweep } from "@/server/reminders";
import { can, isClinician, ROLES, type Permission } from "@/server/permissions";

type Item = [string, string, Permission | null, number?];
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser(), clinician = isClinician(user.role);
  const [bell, photos, post] = dataOpen ? await Promise.all([unread(user.id), photosOf([user.id]), user.role === "PATIENT" || clinician ? unreadMessages(user) : 0]) : [0, new Map<string, string>(), 0];
  after(sweep); // other people's due reminders go out while the site is in use
  // Three separate areas: patients see their own care, clinicians their practice, and the other staff the platform.
  const all: Item[] = user.role === "PATIENT"
    ? [["Welcome", "/account", null], ["Appointments", "/account/appointments", null], ["Messages", "/account/messages", null, post], ["Documents", "/account/documents", null], ["Symptom checks", "/account/assessments", null], ["Notifications", "/account/notifications", null, bell], ["Profile and health", "/account/profile", null]]
    : clinician
      ? [["Welcome", "/clinic", null], ["Schedule", "/clinic/schedule", null], ["Appointments", "/clinic/appointments", null], ["Messages", "/clinic/messages", null, post], ["Availability", "/clinic/availability", null], ["Professional profile", "/clinic/profile", null], ["Notifications", "/account/notifications", null, bell], ["My account", "/account", null]]
      : [["Overview", "/staff", null], ["Staff", "/staff/people", "staff.view"], ["Patients", "/staff/patients", "patients.list"], ["Medical content", "/staff/content", "content.review"], ["Contact messages", "/staff/messages", "messages.handle"], ["Insights", "/staff/insights", "insights.view"], ["Activity log", "/staff/activity", "audit.view"], ["Notifications", "/account/notifications", null, bell], ["My account", "/account", null]];
  return (
    <div className="min-h-dvh bg-mist">
      <p className="bg-sky px-4 py-2 text-center text-[15px] font-semibold">{user.demo ? `Demo account with made-up people and records. ${accountsOpen ? "It is reset every day." : "Changes last a short time, then it resets."} Do not enter real details.` : "Test version. Do not enter real medical details."}</p>
      <header className="border-b border-line bg-paper"><div className="wrap flex h-[72px] items-center justify-between gap-3"><Logo /><div className="flex items-center gap-1.5"><QuickSearch /><div className="hidden text-right text-[15px] leading-tight sm:block"><strong className="block">{user.name}</strong><span className="text-soft">{ROLES[user.role]}</span></div><span className="ml-1 hidden sm:block"><Avatar name={user.name} src={photos.get(user.id)} size="sm" /></span><form action={signOut}><button className="btn btn-line btn-sm ml-2">Sign out</button></form></div></div></header>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-6 py-6 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-10 lg:py-10"><AppNav links={all.filter(([, , p]) => !p || can(user.role, p)).map(([t, h, , n]) => [t, h, n] as [string, string, number?])} /><main id="main" tabIndex={-1} className="min-w-0 outline-none [&_h1]:text-[2.1rem]">{user.deleteAfter && <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-box bg-alert-tint p-5"><p><strong className="block">Your account closes on {day(user.deleteAfter)}</strong>Everything in it will then be deleted for good.</p><form action={undoClose}><button className="btn btn-main btn-sm">Keep my account</button></form></div>}{children}</main></div>
      <footer className="wrap pb-10 text-[15px] text-soft">Emergency in Ghana? Call <a className="link" href="tel:112">112</a>. <Link className="link" href="/safety">When to get urgent help</Link></footer>
      {user.role === "PATIENT" && <AssistantButton patient />}
      {dataOpen && <ReminderWatch since={new Date().toISOString()} />}
    </div>
  );
}
