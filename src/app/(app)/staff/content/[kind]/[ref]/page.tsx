import Link from "next/link";
import { notFound } from "next/navigation";
import { restoreContent } from "@/app/cms-actions";
import { ContentEditor } from "@/components/content-editor";
import { dayTime } from "@/components/ui";
import { db } from "@/db";
import { articles, glossary, sources, specialties } from "@/db/schema";
import { requireUser } from "@/server/auth/current";
import { CMS_KINDS, getItem, history, isKind } from "@/server/cms";

export const metadata = { title: "Edit content" };
const BLANK: Record<string, Record<string, unknown>> = { article: { title: "", kind: "cancer", system: "", aliases: [], summary: "", facts: [], related: [] }, topic: { specialtyId: "", title: "", group: "", summary: "" }, term: { term: "", meaning: "", category: "", aliases: [], article: null, sourceId: "" }, faq: { question: "", answer: "" }, source: { title: "", organisation: "", url: "", published: null, checkedOn: "" } };
export default async function Page({ params, searchParams }: { params: Promise<{ kind: string; ref: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireUser("content.edit");
  const { kind, ref: raw } = await params, sp = await searchParams, ref = decodeURIComponent(raw);
  if (!isKind(kind)) notFound();
  const row = ref === "new" ? null : await getItem(kind, ref);
  if (ref !== "new" && !row) notFound();
  const [src, specs, arts, cats, past] = await Promise.all([db.select({ id: sources.id, key: sources.key, title: sources.title, org: sources.organisation }).from(sources).orderBy(sources.organisation, sources.title), db.select().from(specialties), db.select({ slug: articles.slug, title: articles.title, system: articles.system }).from(articles).orderBy(articles.title), db.selectDistinct({ c: glossary.category }).from(glossary).orderBy(glossary.category), row ? history(kind, ref) : []]);
  const value = row ? Object.fromEntries([...Object.keys(BLANK[kind]), ...(row.body ? ["body"] : [])].map((k) => [k, row[k] ?? null])) : BLANK[kind], name = String(value.title || value.term || value.question || "New"), back = `/staff/content/${kind}/${encodeURIComponent(ref)}`;
  return (
    <div className="space-y-6">
      <div><p className="text-[15px]"><Link className="link" href={`/staff/content?kind=${kind}`}>{CMS_KINDS[kind]}</Link></p><h1 className="mt-1">{row ? name : `Add to ${CMS_KINDS[kind].toLowerCase()}`}</h1></div>
      {(sp.restored || sp.created) && <p role="status" className="rounded-ctl bg-sky px-4 py-3 font-semibold">{sp.restored ? "The earlier version is back on the website." : "Published. You can keep editing it here."}</p>}
      {sp.failed && <p role="alert" className="rounded-ctl bg-alert-tint px-4 py-3 text-alert">That version could not be brought back. One of its sources may have been removed.</p>}
      <ContentEditor key={`${ref}-${row?.editedAt?.getTime() ?? 0}-${sp.restored ?? ""}`} kind={kind} item={row ? ref : null} value={value} sources={src.map((s) => ({ id: s.id, key: s.key, label: `${s.org}: ${s.title}` }))} centres={specs.filter((s) => s.status === "LIVE").map((s) => [s.id, s.centreName])} articles={arts.map((a) => [a.slug, a.title])} systems={[...new Set(arts.map((a) => a.system))].sort()} categories={cats.map((c) => c.c)} />
      {past.length > 0 && <section aria-labelledby="hist" className="rounded-box bg-paper p-6 sm:p-8"><h2 id="hist" className="text-2xl">Earlier versions</h2><ul className="mt-3 [&>li:first-child]:border-t-0">{past.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><span><strong className="block">Before the change on {dayTime(p.createdAt)}</strong><span className="text-[15px] text-soft">{p.author}{p.note ? `: ${p.note}` : ""}</span></span><form action={restoreContent}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={back} /><button className="btn btn-line btn-sm">Bring this version back</button></form></li>)}</ul></section>}
    </div>
  );
}
