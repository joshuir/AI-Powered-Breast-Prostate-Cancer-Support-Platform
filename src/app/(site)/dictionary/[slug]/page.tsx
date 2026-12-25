import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowSquareOut } from "@phosphor-icons/react/dist/ssr";
import { Crumbs, day, JsonLd, abs } from "@/components/ui";
import { getTerm } from "@/server/knowledge";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getTerm((await params).slug);
  return d ? { title: `${d.term.term}: meaning`, description: d.term.meaning, alternates: { canonical: `/dictionary/${d.term.slug}` } } : {};
}
export default async function Term({ params }: P) {
  const d = await getTerm((await params).slug);
  if (!d) notFound();
  const { term: t, source, related, article } = d;
  return (
    <div className="wrap max-w-[1200px] pb-24 pt-10 sm:pt-16">
      <JsonLd data={{ "@type": "DefinedTerm", name: t.term, alternateName: t.aliases, description: t.meaning, url: abs(`/dictionary/${t.slug}`), inDefinedTermSet: abs("/dictionary") }} />
      <Crumbs items={[["Home", "/"], ["Dictionary", "/dictionary"]]} here={t.term} />
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-20">
        <article className="max-w-[60ch]">
          <p className="tag bg-mist text-brand">{t.category}</p>
          <h1 className="mt-4">{t.term}</h1>
          <p className="mt-6 text-2xl leading-snug">{t.meaning}</p>
          {t.aliases.length > 0 && <p className="mt-6 text-soft"><span className="font-semibold text-ink">Also called: </span>{t.aliases.join(", ")}</p>}
          {article && <Link href={`/knowledge/${article.slug}`} className="btn btn-main mt-8">Read about {article.title.toLowerCase()} <ArrowRight className="arrow size-4" aria-hidden /></Link>}
          {source && <p className="mt-10 border-t border-line pt-6 text-[15px] text-soft">Source: {source.organisation}. <a href={source.url} target="_blank" rel="noopener noreferrer" className="link">{source.title}<ArrowSquareOut className="ml-1 inline size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>. Checked {day(new Date(source.checkedOn))}.</p>}
        </article>
        <aside className="space-y-8">
          {related.length > 0 && <nav aria-label="Related words"><h2 className="mb-3 text-lg">Related words</h2><dl className="border-b border-line">{related.map((r) => <div key={r.slug} className="border-t border-line py-3"><dt><Link href={`/dictionary/${r.slug}`} className="link">{r.term}</Link></dt><dd className="mt-1 text-[15px] text-soft">{r.meaning}</dd></div>)}</dl></nav>}
          <Link href="/dictionary" className="link inline-flex min-h-11 items-center gap-2">All words A to Z <ArrowRight className="arrow size-4" aria-hidden /></Link>
        </aside>
      </div>
    </div>
  );
}
