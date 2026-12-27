import Link from "next/link";
import { runSourceCheck } from "@/app/cms-actions";
import { ContentTabs } from "@/components/content-tabs";
import { Empty } from "@/components/care";
import { Submit, Form } from "@/components/form";
import { day, dayTime } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
import { freshness, REVIEW_MONTHS } from "@/server/freshness";
import { can } from "@/server/permissions";
export const metadata = { title: "Up to date?" };
export const maxDuration = 60;
async function run() { "use server"; await runSourceCheck(); return { ok: true, message: "40 sources checked." }; }
export default async function Page() {
  const { user } = await requireUser("content.review"), f = await freshness(), edit = can(user.role, "content.edit"), checked = f.rows.filter((r) => r.linkCheckedAt).length;
  return <div className="space-y-6"><div><h1>Is our content up to date?</h1><p className="mt-1 max-w-[64ch] text-soft">Every day the site opens a share of its sources to see whether they still exist and whether the publisher has changed them. Clinicians decide what to update.</p></div><ContentTabs on="freshness" edit={edit} />
    <section aria-label="Check" className="flex flex-wrap items-center justify-between gap-4 rounded-box bg-paper p-6 sm:p-8"><p><strong className="block">{checked} of {f.rows.length} sources checked</strong><span className="text-soft">{f.last ? `Last check ${dayTime(f.last)}` : "No check has run yet"}</span></p><Form action={run} className="space-y-3"><Submit>Check 40 more now</Submit></Form></section>
    <section aria-labelledby="att" className="rounded-box bg-paper p-6 sm:p-8"><h2 id="att" className="text-2xl">Sources that need a look</h2><p className="mt-1 text-soft">Read the source again, update our pages if needed, then set a new “last read” date on the source.</p>
      <div className="mt-4">{!f.attention.length ? <Empty>{checked ? "None. Every checked source is still there and was read in the last 12 months." : "Nothing to show until the first check."}</Empty> : <ul className="[&>li:first-child]:border-t-0">{f.attention.map((s) => <li key={s.id} className="border-t border-line py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1 basis-[260px]"><a className="link font-semibold" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<span className="sr-only"> (opens in a new tab)</span></a><span className="block text-[15px] text-soft">{s.organisation}. {s.linkState === "broken" ? "The page no longer opens." : s.changedAt ? `The publisher changed it, noticed ${day(s.changedAt)}.` : `Last read ${s.checkedOn}.`}</span>{s.uses.length > 0 && <span className="block text-[15px]">Used on: {s.uses.slice(0, 6).map((u, i) => <span key={u.ref}>{i > 0 && ", "}<Link className="link" href={`/staff/content/${u.kind}/${u.ref}`}>{u.title}</Link></span>)}{s.uses.length > 6 && ` and ${s.uses.length - 6} more`}</span>}</div>{edit && <Link className="btn btn-line btn-sm" href={`/staff/content/source/${s.id}`}>Update source</Link>}</div></li>)}</ul>}</div></section>
    <section aria-labelledby="rev" className="rounded-box bg-paper p-6 sm:p-8"><h2 id="rev" className="text-2xl">Approved pages due for another review</h2><div className="mt-4">{!f.reviewDue.length ? <Empty>None. Pages are listed here {REVIEW_MONTHS} months after a clinician approved them.</Empty> : <ul className="list-disc space-y-1 pl-5">{f.reviewDue.map((p) => <li key={p.ref}><Link className="link" href={`/staff/content/${p.kind}/${p.ref}`}>{p.title}</Link></li>)}</ul>}</div></section></div>;
}
