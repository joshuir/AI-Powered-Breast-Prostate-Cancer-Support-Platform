import { desc, gte, sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { dailyCounts } from "@/db/schema";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Insights" };
type Row = { metric: string; label: string; n: number };
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const List = ({ rows, title, metric, none }: { rows: Row[]; title: string; metric: string; none: string }) => { const ls = rows.filter((r) => r.metric === metric).slice(0, 10), max = ls[0]?.n ?? 1; return <section className="rounded-box bg-paper p-6 sm:p-8"><h2 className="text-xl">{title}</h2>{ls.length ? <ol className="mt-4 space-y-3">{ls.map((r) => <li key={r.label}><div className="flex justify-between gap-4 text-[15px]"><span className="break-all">{r.label}</span><strong>{r.n}</strong></div><div className="mt-1 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-brand" style={{ width: `${(r.n / max) * 100}%` }} /></div></li>)}</ol> : <p className="mt-2 text-soft">{none}</p>}</section>; };
export default async function Page() {
  await requireUser("insights.view");
  const since = daysAgo(29), total = raw<number>`sum(${dailyCounts.count})::int`;
  const rows = await db.select({ metric: dailyCounts.metric, label: dailyCounts.label, n: total }).from(dailyCounts).where(gte(dailyCounts.day, since)).groupBy(dailyCounts.metric, dailyCounts.label).orderBy(desc(total));
  const sum = (m: string, l?: string) => rows.filter((r) => r.metric === m && (l === undefined || r.label === l)).reduce((a, r) => a + r.n, 0);
  return <div className="space-y-6"><div><h1>Insights</h1><p className="mt-1 max-w-[62ch] text-soft">The last 30 days, as totals. Nothing here can be traced to a person, and nothing is sent to Google.</p></div>
    <dl className="grid gap-px overflow-hidden rounded-box bg-line sm:grid-cols-4">{([["New patient accounts", sum("registrations")], ["Patient sign-ins", sum("sign_ins", "patients")], ["Staff sign-ins", sum("sign_ins", "staff")], ["Contact messages", sum("contact_messages")]] as const).map(([t, n]) => <div key={t} className="bg-paper p-6"><dt className="text-[15px] text-soft">{t}</dt><dd className="mt-1 font-head text-4xl font-semibold">{n}</dd></div>)}</dl>
    <div className="grid gap-6 xl:grid-cols-2"><List rows={rows} title="Most-read health pages" metric="page_views" none="No visits counted yet." /><List rows={rows} title="Common searches" metric="search" none="No searches counted yet." /><List rows={rows} title="Searches with no result" metric="search_empty" none="None. Every counted search found something." /></div></div>;
}
