import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowSquareOut } from "@phosphor-icons/react/dist/ssr";
import { Crumbs, day, JsonLd, RowLink, Urgent, abs } from "@/components/ui";
import { BRAND } from "@/content/brand";
import { getTopic, getTopics } from "@/server/content";
import { count } from "@/server/counts";

type P = { params: Promise<{ centre: string; topic: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params, d = await getTopic(p.centre, p.topic);
  if (!d) return {};
  return { title: d.topic.title, description: d.topic.summary, alternates: { canonical: `/${p.centre}/${p.topic}` }, openGraph: { type: "article", title: d.topic.title, description: d.topic.summary },
    ...(d.topic.review !== "APPROVED" && { robots: { index: false, follow: true } }) }; // only reviewed medical pages may appear in search engines
}
export default async function Topic({ params }: P) {
  const p = await params, d = await getTopic(p.centre, p.topic);
  if (!d) notFound();
  const { specialty: s, topic: t, refs, reviewer } = d, url = `/${s.slug}/${t.slug}`;
  const near = (await getTopics(s.id)).filter((x) => x.group === t.group && x.id !== t.id).slice(0, 4);
  after(() => count("page_views", url));
  const approved = t.review === "APPROVED" && t.reviewedAt;
  return (
    <div className={`theme-${s.theme}`}>
      <JsonLd data={{ "@type": "MedicalWebPage", name: t.title, description: t.summary, url: abs(url), about: { "@type": "MedicalCondition", name: s.name }, audience: { "@type": "MedicalAudience", audienceType: "Patient" }, citation: refs.map((r) => r.url), ...(approved && { lastReviewed: t.reviewedAt!.toISOString().slice(0, 10), reviewedBy: { "@type": "Person", name: reviewer } }) }} />
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: [["Home", "/"], [s.name, `/${s.slug}`], [t.title, url]].map(([name, q], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(q) })) }} />
      <header style={{ background: "var(--tint)", color: "var(--dark)" }}><div className="wrap py-12 lg:py-20"><Crumbs items={[["Home", "/"], [s.name, `/${s.slug}`]]} here={t.title} /><h1 className="max-w-[17ch]">{t.title}</h1><p className="mt-5 max-w-[52ch] text-xl">{t.summary}</p></div></header>
      <div className="wrap grid gap-14 py-14 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-20">
        <article className="max-w-[66ch] space-y-9">
          {t.body.map((b, i) => {
            const marks = b.cite?.map((k) => refs.findIndex((r) => r.key === k) + 1).filter(Boolean) ?? [];
            const cites = marks.length > 0 && <sup className="ml-0.5 whitespace-nowrap text-[13px] font-semibold">{marks.map((n, j) => <a key={n} href={`#source-${n}`} aria-label={`Source ${n}`} className="px-0.5 underline-offset-2 hover:underline" style={{ color: "var(--accent)" }}>{n}{j < marks.length - 1 && ","}</a>)}</sup>;
            if (b.urgent) return <Urgent key={i} title={b.h!}>{b.p}{cites}</Urgent>;
            return <section key={i}>{b.h && <h2 className="mb-3 text-[1.6rem]">{b.h}{b.list && !b.p && cites}</h2>}{b.p && <p className={!b.h && i === 0 ? "text-xl" : ""}>{b.p}{cites}</p>}{b.list && <ul className="mt-3 space-y-2.5">{b.list.map((l) => <li key={l} className="flex gap-3"><span aria-hidden className="mt-[.62em] size-2 shrink-0 rounded-full" style={{ background: "var(--accent)" }} />{l}</li>)}</ul>}</section>;
          })}
          {refs.length > 0 && <section className="border-t border-line pt-8"><h2 className="text-[1.35rem]">Sources</h2><ol className="mt-4 space-y-3 text-[15px]">{refs.map((r, i) => <li key={r.id} id={`source-${i + 1}`} className="flex gap-3 target:rounded-ctl target:bg-mist target:p-2"><span className="w-5 shrink-0 font-semibold">{i + 1}</span><span>{r.organisation}. <a href={r.url} target="_blank" rel="noopener noreferrer" className="link">{r.title}<ArrowSquareOut className="ml-1 inline size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>. {r.published ? `Published ${r.published}.` : "No publication date given."} Checked {day(new Date(r.checkedOn))}.</span></li>)}</ol></section>}
        </article>
        <aside className="space-y-10">
          <div className="rounded-box bg-mist p-6"><h2 className="text-lg">{approved ? "Reviewed by a clinician" : "Waiting for clinical review"}</h2><p className="mt-2 text-[15px]">{approved ? `${reviewer}, ${day(t.reviewedAt!)}.` : "This page is written from the sources listed. A clinician has not approved it yet."}</p><p className="mt-3 text-[15px]">It is general information, not a diagnosis.</p></div>
          {near.length > 0 && <nav aria-label="Related topics"><h2 className="mb-3 text-lg">Related topics</h2><ul className="border-b border-line">{near.map((x) => <RowLink key={x.id} href={`/${s.slug}/${x.slug}`} title={x.title} />)}</ul></nav>}
          <p className="text-[15px]">Emergency in Ghana? Call <a className="link" href={`tel:${BRAND.emergency}`}>{BRAND.emergency}</a>. <Link className="link" href="/safety">When to get urgent help</Link></p>
        </aside>
      </div>
    </div>
  );
}
