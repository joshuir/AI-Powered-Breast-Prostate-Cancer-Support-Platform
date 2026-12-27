import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { day } from "@/components/ui";
import { Pager } from "@/components/pager";
import Link from "next/link";
import { requireUser } from "@/server/auth/current";
import { can } from "@/server/permissions";
export const metadata = { title: "Patients" };
const SIZE = 25;
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const { user } = await requireUser("patients.list"), assign = can(user.role, "care.assign");
  const sp = await searchParams, q = (sp.q ?? "").trim().slice(0, 80), like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const page = Math.max(1, Number(sp.page) || 1), where = and(eq(users.role, "PATIENT"), eq(users.demo, user.demo), q ? or(ilike(users.name, like), ilike(users.email, like)) : undefined);
  const [[{ n }], rows] = await Promise.all([db.select({ n: count() }).from(users).where(where), db.select({ id: users.id, name: users.name, email: users.email, at: users.createdAt, ok: users.emailVerifiedAt }).from(users).where(where).orderBy(asc(users.name)).limit(SIZE).offset((page - 1) * SIZE)]);
  return <div className="space-y-6"><div><h1>Patients</h1><p className="mt-1 text-soft">Account details only. Medical records are not shown here. </p></div>
    <form action="/staff/patients" className="flex flex-wrap items-end gap-3"><div className="min-w-0 flex-1 basis-[240px]"><label htmlFor="pq" className="mb-1.5 block font-semibold">Find by name or email</label><input id="pq" name="q" defaultValue={q} autoComplete="off" className="input" /></div><button className="btn btn-line">Find</button></form>
    {rows.length ? <div className="relative overflow-x-auto rounded-box bg-paper p-3 sm:p-5" tabIndex={0} role="region" aria-label="Patients"><table className="data"><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Email confirmed</th><th scope="col">Created</th>{assign && <th scope="col"><span className="sr-only">Care team</span></th>}</tr></thead><tbody>{rows.map((u) => <tr key={u.id}><th scope="row" className="!border-line !text-[15px] !text-ink">{u.name}</th><td>{u.email}</td><td>{u.ok ? "Yes" : "No"}</td><td className="whitespace-nowrap">{day(u.at)}</td>{assign && <td><Link className="link whitespace-nowrap" href={`/staff/patients/${u.id}`}>Care team<span className="sr-only"> for {u.name}</span></Link></td>}</tr>)}</tbody></table></div> : <p className="rounded-box bg-paper p-6">{q ? "Nobody matches that name or email." : "No patient accounts yet."}</p>}
    <Pager page={page} pages={Math.ceil(n / SIZE)} href={(p) => `/staff/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} /></div>;
}
