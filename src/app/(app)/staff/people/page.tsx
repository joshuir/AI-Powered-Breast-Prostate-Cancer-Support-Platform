import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { practitioners, users } from "@/db/schema";
import { Field, Form, Submit } from "@/components/form";
import { changeStaff, invite, verifyPractitioner } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { can, manageableRoles, ROLES } from "@/server/permissions";
export const metadata = { title: "Staff" };
const STATUS = { ACTIVE: ["Active", "bg-sky"], INVITED: ["Invited", "bg-mist"], SUSPENDED: ["Suspended", "bg-alert-tint text-alert"] } as const;
export default async function Page() {
  const { user } = await requireUser("staff.view"), roles = manageableRoles(user.role), opts = roles.map((r): [string, string] => [r, ROLES[r]]);
  const rows = await db.select().from(users).leftJoin(practitioners, eq(practitioners.userId, users.id)).where(and(ne(users.role, "PATIENT"), eq(users.demo, user.demo))).orderBy(asc(users.name));
  return <div className="space-y-6"><h1>Staff</h1>
    {roles.length > 0 && <section className="rounded-box bg-paper p-6 sm:p-8"><h2 className="mb-5 text-xl">Invite someone</h2><Form action={invite} className="grid items-start gap-5 md:grid-cols-3"><Field label="Full name" name="name" autoComplete="off" /><Field label="Email" name="email" type="email" autoComplete="off" /><Field label="Role" name="role" options={opts} /><Submit className="btn btn-main md:col-start-1">Send invitation</Submit></Form></section>}
    <ul className="space-y-3">{rows.map(({ users: u, practitioners: p }) => { const mine = u.id !== user.id && roles.includes(u.role), [label, tone] = STATUS[u.status]; return <li key={u.id} className="rounded-box bg-paper p-5 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><strong className="block">{u.name}{u.id === user.id && " (you)"}</strong><span className="block break-all text-[15px] text-soft">{u.email}</span><span className="block text-[15px]">{ROLES[u.role]}, two-step sign-in {u.mfaEnabledAt ? "on" : "not set up"}</span></div><span className={`tag ${tone}`}>{label}</span></div>
      {p && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-[15px]"><span>{p.profession}. {p.registrationBody}, number {p.registrationNumber}. <strong>{p.verifiedAt ? "Confirmed" : "Not checked"}</strong></span>{!p.verifiedAt && u.id !== user.id && can(user.role, "practitioners.verify") && <form action={verifyPractitioner}><input type="hidden" name="id" value={u.id} /><button className="btn btn-main btn-sm">I have checked this registration</button></form>}</div>}
      {mine && <details className="mt-2"><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Change access</summary><div className="grid gap-4 pt-3 sm:grid-cols-2"><Form action={changeStaff} className="space-y-3"><input type="hidden" name="id" value={u.id} /><input type="hidden" name="do" value="role" /><Field label="Role" name="role" options={opts} defaultValue={u.role} /><Submit className="btn btn-line btn-sm">Save role</Submit></Form><Form action={changeStaff} className="space-y-3"><input type="hidden" name="id" value={u.id} /><input type="hidden" name="do" value={u.status === "SUSPENDED" ? "restore" : "suspend"} /><p className="text-[15px]">{u.status === "SUSPENDED" ? "They cannot sign in." : "Suspending signs them out at once."}</p><Submit className="btn btn-line btn-sm">{u.status === "SUSPENDED" ? "Restore account" : "Suspend account"}</Submit></Form></div></details>}
    </li>; })}</ul></div>;
}
