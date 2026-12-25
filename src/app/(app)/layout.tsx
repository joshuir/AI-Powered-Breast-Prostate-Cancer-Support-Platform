import Link from "next/link";
import { Logo } from "@/components/ui";
import { AppNav } from "@/components/appnav";
import { QuickSearch } from "@/components/search";
import { signOut } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { accountsOpen } from "@/db";
import { unread } from "@/server/care";
import { can, isStaff, ROLES, type Permission } from "@/server/permissions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const bell = accountsOpen ? await unread(user.id) : 0;
  const all: [string, string, Permission | null, number?][] = user.role === "PATIENT"
    ? [["Overview", "/account", null], ["Symptom checks", "/account/assessments", null], ["Appointments", "/account/appointments", null], ["Documents", "/account/documents", null], ["Notifications", "/account/notifications", null, bell], ["Health profile", "/account/profile", null]]
    : [
        ...(isStaff(user.role) ? [["Overview", "/staff", null], ["Staff", "/staff/people", "staff.view"], ["Patients", "/staff/patients", "patients.list"], ["Medical content", "/staff/content", "content.review"], ["Messages", "/staff/messages", "messages.handle"], ["Insights", "/staff/insights", "insights.view"], ["Activity log", "/staff/activity", "audit.view"]] as [string, string, Permission | null][] : []),
        ["Clinic", "/clinic", "records.view_assigned"], ["Schedule", "/clinic/schedule", "records.view_assigned"], ["Public profile", "/clinic/profile", "records.view_assigned"],
        ["Notifications", "/account/notifications", null, bell], ["My account", "/account", null],
      ];
  return (
    <div className="min-h-dvh bg-mist">
      <p className="bg-sky px-4 py-2 text-center text-[15px] font-semibold">Test version. Do not enter real medical details.</p>
      <header className="border-b border-line bg-paper"><div className="wrap flex h-[72px] items-center justify-between gap-3"><Logo /><div className="flex items-center gap-1.5"><QuickSearch /><div className="hidden text-right text-[15px] leading-tight sm:block"><strong className="block">{user.name}</strong><span className="text-soft">{ROLES[user.role]}</span></div><form action={signOut}><button className="btn btn-line btn-sm ml-2">Sign out</button></form></div></div></header>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-6 py-6 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-10 lg:py-10"><AppNav links={all.filter(([, , p]) => !p || can(user.role, p)).map(([t, h, , n]) => [t, h, n] as [string, string, number?])} /><main id="main" tabIndex={-1} className="min-w-0 outline-none [&_h1]:text-[2.1rem]">{children}</main></div>
      <footer className="wrap pb-10 text-[15px] text-soft">Emergency in Ghana? Call <a className="link" href="tel:112">112</a>. <Link className="link" href="/safety">When to get urgent help</Link></footer>
    </div>
  );
}
