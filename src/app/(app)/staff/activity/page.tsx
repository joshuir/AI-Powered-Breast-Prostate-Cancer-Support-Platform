import { count, desc } from "drizzle-orm";
import { db } from "@/db";
import { auditLog } from "@/db/schema";
import { dayTime } from "@/components/ui";
import { Pager } from "@/components/pager";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Activity log" };
const SIZE = 50;
const words = (a: string) => { const t = a.replace(/[._]/g, " "); return t[0].toUpperCase() + t.slice(1); };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireUser("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [[{ n }], rows] = await Promise.all([db.select({ n: count() }).from(auditLog), db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(SIZE).offset((page - 1) * SIZE)]);
  return <div className="space-y-6"><div><h1>Activity log</h1><p className="mt-1 text-soft">Entries cannot be edited or deleted.</p></div><div className="overflow-x-auto rounded-box bg-paper p-3 sm:p-5"><table className="data"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Details</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{dayTime(r.createdAt)}</td><td>{r.actorLabel}</td><td>{words(r.action)}</td><td>{r.detail ? Object.entries(r.detail).map(([k, v]) => `${k}: ${v}`).join(", ") : ""}</td></tr>)}</tbody></table></div><Pager page={page} pages={Math.ceil(n / SIZE)} path="/staff/activity" /></div>;
}
