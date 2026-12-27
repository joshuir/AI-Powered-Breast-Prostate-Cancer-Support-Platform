import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowRight, ArrowSquareOut, Stethoscope } from "@phosphor-icons/react/dist/ssr";
import { Crumbs, day, JsonLd, Urgent, abs } from "@/components/ui";
import { CancerStats } from "@/components/stats";
import { ResearchLink } from "@/components/research";
import { siteOf } from "@/content/stats";
import { SystemIcon } from "@/components/icons";
import { BRAND } from "@/content/brand";
import { getArticle } from "@/server/knowledge";
import { count } from "@/server/counts";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getArticle((await params).slug);
  if (!d) return {};
  const a = d.article;
  return { title: a.kind === "cancer" ? `${a.title}: symptoms, causes, diagnosis and treatment` : a.title, description: a.summary, alternates: { canonical: `/knowledge/${a.slug}` }, openGraph: { type: "article", title: a.title, description: a.summary },
    ...(a.review !== "APPROVED" && { robots: { index: false, follow: true } }) };
}

export default async function Entry({ params }: P) {
  const d = await getArticle((await params).slug);
  if (!d) notFound();
  const { article: a, refs, reviewer, words, related } = d, url = `/knowledge/${a.slug}`;
  const approved = a.review === "APPROVED" && a.reviewedAt;
  const toc = [...a.body.filter((b) => b.id && b.h), ...(a.kind === "cancer" && siteOf(a.slug) ? [{ id: "statistics", h: "Statistics" }] : [])];
  after(() => count("page_views", url));
  return (
    <div>
      <JsonLd data={{ "@type": "MedicalWebPage", name: a.title, description: a.summary, url: abs(url), about: a.kind === "cancer" ? { "@type": "MedicalCondition", name: a.title, alternateName: a.aliases } : undefined, audience: { "@type": "MedicalAudience", audienceType: "Patient" }, citation: refs.map((r) => r.url), ...(approved && { lastReviewed: a.reviewedAt!.toISOString().slice(0, 10), reviewedBy: { "@type": "Person", name: reviewer } }) }} />
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Knowledge Centre", "/knowledge"], [a.title, url]].map(([name, q], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(q) })) }} />
      <header className="border-b border-line bg-mist">
        <div className="wrap grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-16">
          <div><Crumbs items={[["Home", "/"], ["Knowledge Centre", "/knowledge"]]} here={a.title} />
            <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[.08em] text-soft"><SystemIcon system={a.system} className="size-4 text-brand" />{a.kind === "cancer" ? a.system : "Explainer"}</p>
            <h1 className="mt-3 max-w-[18ch]">{a.title}</h1>
            <p className="mt-5 max-w-[56ch] text-xl text-soft">{a.summary}</p>
            {a.aliases.length > 0 && <p className="mt-5 max-w-[70ch] text-[15px] text-soft"><span className="font-semibold text-ink">Also called: </span>{a.aliases.join(", ")}</p>}
          </div>
          {(a.facts.length > 0 || a.centre) && <aside aria-label="Key facts" className="self-end rounded-box bg-paper p-6 shadow-[0_1px_0_var(--color-line)]">
            <h2 className="text-lg">Key facts</h2>
            <dl className="mt-3">{a.facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-line py-2.5 text-[15px]"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
            {a.centre && <Link href={`/${a.centre}`} className="btn btn-main btn-sm mt-4 w-full">Open the full centre</Link>}
          </aside>}
        </div>
      </header>

      <div className="wrap grid gap-14 py-14 lg:grid-cols-[220px_minmax(0,1fr)_280px] lg:gap-12">
        <nav aria-label="On this page" className="hidden lg:block"><div className="sticky top-28"><h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-soft">On this page</h2><ul className="mt-3 space-y-0.5 border-l border-line">{toc.map((b) => <li key={b.id}><a href={`#${b.id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-[15px] hover:border-brand hover:text-brand">{b.h}</a></li>)}{refs.length > 0 && <li><a href="#sources" className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-[15px] hover:border-brand hover:text-brand">Sources</a></li>}</ul></div></nav>

        <article className="min-w-0 max-w-[68ch] space-y-8">
          {a.body.map((b, i) => {
            const marks = b.cite?.map((k) => refs.findIndex((r) => r.key === k) + 1).filter(Boolean) ?? [];
            const cites = marks.length > 0 && <sup className="ml-0.5 whitespace-nowrap text-[13px] font-semibold">{marks.map((n, j) => <a key={n} href={`#source-${n}`} aria-label={`Source ${n}`} className="px-0.5 text-brand underline-offset-2 hover:underline">{n}{j < marks.length - 1 && ","}</a>)}</sup>;
            if (b.urgent) return <div key={i} id={b.id} className="scroll-mt-28"><Urgent title={b.h!}>{b.p}{cites}</Urgent></div>;
            return <section key={i} id={b.id} className={b.id ? "scroll-mt-28" : ""}>{b.h && <h2 className="mb-3 text-[1.6rem]">{b.h}{b.list && !b.p && cites}</h2>}{b.p && <p className={b.h ? "" : "text-[15px] text-soft"}>{b.p}{b.h && cites}</p>}{b.list && <ul className="mt-3 space-y-2.5">{b.list.map((l) => <li key={l} className="flex gap-3"><span aria-hidden className="mt-[.62em] size-2 shrink-0 rounded-full bg-brand" />{l}</li>)}</ul>}</section>;
          })}
          {a.kind === "cancer" && siteOf(a.slug) && <section id="statistics" className="scroll-mt-28"><h2 className="mb-3 text-[1.6rem]">Statistics</h2><CancerStats slug={a.slug} /></section>}
          {a.kind === "cancer" && <div className="rounded-box bg-mist p-6"><h2 className="text-xl">What does the research say?</h2><p className="mt-2">See guidelines, reviews, trials and studies from Africa on {a.title.toLowerCase()}, with the authors’ own conclusions.</p><ResearchLink q="" cancer={a.slug} className="btn btn-main btn-sm mt-4">Make a research report</ResearchLink></div>}
          {a.kind === "cancer" && <div className="rounded-box border-[1.5px] border-dashed border-brand/50 p-6"><h2 className="text-xl">Worried about a symptom?</h2><p className="mt-2">The symptom check helps you organise what you notice and tells you how soon to be seen. It never diagnoses.</p><div className="mt-4 flex flex-wrap gap-3"><Link href="/assessment" className="btn btn-main btn-sm">Start a symptom check</Link><Link href="/specialists" className="btn btn-line btn-sm">Find a specialist</Link></div></div>}
          {refs.length > 0 && <section id="sources" className="scroll-mt-28 border-t border-line pt-8"><h2 className="text-[1.35rem]">Sources</h2><ol className="mt-4 space-y-3 text-[15px]">{refs.map((r, i) => <li key={r.id} id={`source-${i + 1}`} className="flex gap-3 target:rounded-ctl target:bg-mist target:p-2"><span className="w-5 shrink-0 font-semibold">{i + 1}</span><span>{r.organisation}. <a href={r.url} target="_blank" rel="noopener noreferrer" className="link">{r.title}<ArrowSquareOut className="ml-1 inline size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>. {r.published ? `Published ${r.published}.` : "No publication date given."} Checked {day(new Date(r.checkedOn))}.</span></li>)}</ol></section>}
        </article>

        <aside className="space-y-10">
          <div className="rounded-box bg-mist p-6"><Stethoscope weight="duotone" className="size-7 text-brand" aria-hidden /><h2 className="mt-3 text-lg">{approved ? "Reviewed by a clinician" : "Waiting for clinical review"}</h2><p className="mt-2 text-[15px]">{approved ? `${reviewer}, ${day(a.reviewedAt!)}.` : "Written from the sources listed. A clinician has not approved it yet."}</p><p className="mt-3 text-[15px]">General information, not a diagnosis.</p></div>
          {words.length > 0 && <nav aria-label="Words used here"><h2 className="mb-3 text-lg">Words used here</h2><ul className="flex flex-wrap gap-2">{words.map((w) => <li key={w.slug}><Link href={`/dictionary/${w.slug}`} title={w.meaning} className="inline-flex min-h-10 items-center rounded-full bg-mist px-3.5 text-[15px] font-semibold hover:bg-line">{w.term}</Link></li>)}</ul></nav>}
          {related.length > 0 && <nav aria-label="Related cancers"><h2 className="mb-3 text-lg">Related</h2><ul className="border-b border-line">{related.map((r) => <li key={r.slug}><Link href={`/knowledge/${r.slug}`} className="row group"><span className="font-semibold">{r.title}</span><ArrowRight className="arrow size-4 shrink-0 text-brand" aria-hidden /></Link></li>)}</ul></nav>}
          <p className="text-[15px]">Emergency in Ghana? Call <a className="link" href={`tel:${BRAND.emergency}`}>{BRAND.emergency}</a>. <Link className="link" href="/safety">When to get urgent help</Link></p>
        </aside>
      </div>
    </div>
  );
}
