import Link from "next/link";
import { ArrowRight, BookOpen } from "@phosphor-icons/react/dist/ssr";
import { Crumbs, JsonLd, abs } from "@/components/ui";
import { BrowseCancers } from "@/components/knowledge";
import { SearchBox } from "@/components/search";
import { SYSTEMS } from "@/content/cancers";
import { getArticles, getTerms } from "@/server/knowledge";
import { getSpecialties } from "@/server/content";
import { db } from "@/db";
import { sources } from "@/db/schema";

export const metadata = { title: "Cancer Knowledge Centre: every cancer type explained", description: "Plain-language entries on cancer types, symptoms, causes, prevention, diagnosis, stages and treatment, with sources from WHO, IARC, NHS and NCI.", alternates: { canonical: "/knowledge" } };

export default async function Page() {
  const [all, terms, specs, refs] = await Promise.all([getArticles(), getTerms(), getSpecialties(), db.$count(sources)]);
  const cancers = all.filter((a) => a.kind === "cancer"), concepts = all.filter((a) => a.kind === "concept");
  const systems = SYSTEMS.filter((s) => cancers.some((c) => c.system === s));
  const featured = ["Biopsy", "Metastasis", "HPV", "Stage", "Chemotherapy", "Tumour marker"].map((t) => terms.find((x) => x.term === t)).filter(Boolean) as typeof terms;
  return (<>
    <JsonLd data={{ "@type": "CollectionPage", name: "Cancer Knowledge Centre", url: abs("/knowledge"), hasPart: cancers.map((c) => ({ "@type": "MedicalWebPage", name: c.title, url: abs(`/knowledge/${c.slug}`) })) }} />
    <header className="relative overflow-hidden bg-deep text-white">
      <div aria-hidden className="kc-grid absolute inset-0 opacity-50" />
      <div className="wrap relative grid gap-10 py-14 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:py-24">
        <div><div className="[&_a]:text-white/70 [&_li]:text-white/80 [&_li[aria-current]]:text-white"><Crumbs items={[["Home", "/"]]} here="Knowledge Centre" /></div>
          <h1 className="max-w-[14ch]">Cancer Knowledge Centre</h1>
          <p className="mt-5 max-w-[48ch] text-xl text-white/80">{cancers.length} cancer types and {terms.length} medical words, each explained in plain language and linked to its sources.</p><div className="mt-8 max-w-xl"><SearchBox dark /></div></div>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-box bg-white/15 text-center">{[[cancers.length, "cancer types"], [terms.length, "dictionary words"], [refs, "cited sources"]].map(([n, l]) => <div key={l} className="bg-deep/80 p-4 sm:p-6"><dt className="sr-only">{l}</dt><dd><span className="block font-head text-2xl font-semibold sm:text-3xl">{n}</span><span className="text-[13px] text-white/70">{l}</span></dd></div>)}</dl>
      </div>
    </header>

    <section className="wrap sect" aria-labelledby="types"><h2 id="types" className="mb-8">Cancer types A to Z</h2><BrowseCancers items={cancers} systems={[...systems]} /></section>

    <section className="bg-mist"><div className="wrap sect grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
      <div><h2>Understand cancer</h2><p className="mt-4 max-w-[42ch] text-lg text-soft">Guides on causes, prevention, diagnosis, treatment, new research, statistics and caring for someone.</p><Link href="/research" className="btn btn-main mt-6">Open Cancer research</Link></div>
      <ul className="grid gap-4 sm:grid-cols-2">{concepts.map((c) => <li key={c.slug}><Link href={`/knowledge/${c.slug}`} className="group flex h-full flex-col rounded-box bg-paper p-6 hover:shadow-[0_10px_30px_-18px_rgba(10,13,20,.45)]"><span className="font-head text-xl font-semibold">{c.title}</span><span className="mt-2 flex-1 text-[15px] text-soft">{c.summary}</span><ArrowRight className="arrow mt-4 size-5 text-brand" aria-hidden /></Link></li>)}</ul>
    </div></section>

    <section className="wrap sect grid gap-12 lg:grid-cols-2 lg:gap-20">
      <div><BookOpen weight="duotone" className="size-10 text-brand" aria-hidden /><h2 className="mt-4">Cancer dictionary</h2><p className="mt-4 max-w-[46ch] text-lg text-soft">Words you may hear from doctors, on reports or in research, from adenocarcinoma to the Whipple procedure.</p><Link href="/dictionary" className="btn btn-main mt-8">Open the dictionary</Link></div>
      <dl className="border-b border-line">{featured.map((t) => <div key={t.slug} className="border-t border-line py-4"><dt><Link href={`/dictionary/${t.slug}`} className="link">{t.term}</Link></dt><dd className="mt-1 text-soft">{t.meaning}</dd></div>)}</dl>
    </section>

    <section className="bg-deep text-white"><div className="wrap sect grid gap-10 lg:grid-cols-2 lg:gap-20">
      <div><h2>Full centres for breast and prostate cancer</h2><p className="mt-4 max-w-[46ch] text-lg text-white/80">In-depth guides on every stage, from first symptoms to living with cancer.</p></div>
      <ul className="grid gap-4 sm:grid-cols-2">{specs.map((s) => <li key={s.id}><Link href={`/${s.slug}`} className="group flex min-h-28 flex-col justify-between rounded-box bg-white/10 p-6 hover:bg-white/15"><span className="font-head text-xl font-semibold">{s.centreName}</span><ArrowRight className="arrow size-5 text-sky" aria-hidden /></Link></li>)}</ul>
    </div></section>

    <section className="wrap py-12 text-[15px] text-soft"><p className="max-w-[80ch]">Entries are written from the sources listed on each page and are waiting for clinical review unless marked otherwise. They are general information, not a diagnosis. The organisations we cite have not reviewed or endorsed this website.</p></section>
  </>);
}
