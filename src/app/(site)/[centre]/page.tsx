import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Crumbs, JsonLd, RowLink, abs } from "@/components/ui";
import { Art } from "@/components/art";
import { getSpecialty, getTopics } from "@/server/content";
import { count } from "@/server/counts";

type P = { params: Promise<{ centre: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await getSpecialty((await params).centre);
  return s ? { title: `${s.centreName}: symptoms, tests and treatment`, description: s.intro, alternates: { canonical: `/${s.slug}` } } : {};
}
export default async function Centre({ params }: P) {
  const s = await getSpecialty((await params).centre);
  if (!s) notFound();
  const topics = await getTopics(s.id);
  after(() => count("page_views", `/${s.slug}`));
  return (
    <div className={`theme-${s.theme}`}>
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: [["Home", "/"], [s.name, `/${s.slug}`]].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p) })) }} />
      <header className="relative overflow-hidden" style={{ background: "var(--tint)", color: "var(--dark)" }}>
        <Art theme={s.theme} className="absolute -bottom-44 -right-20 size-[340px] opacity-60 md:bottom-auto md:right-0 md:top-1/2 md:size-[560px] md:-translate-y-1/2" />
        <div className="wrap relative pb-44 pt-12 md:py-20 lg:py-28"><Crumbs items={[["Home", "/"]]} here={s.name} /><h1 className="max-w-[10ch]">{s.centreName}</h1><p className="mt-5 max-w-[36ch] text-xl">{s.intro}</p></div>
      </header>
      {["Understand", "Find out", "Treat and recover"].map((g) => (
        <section key={g} className="wrap grid gap-6 border-line py-14 not-last:border-b lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-20">
          <h2>{{ "Understand": "Symptoms and risk", "Find out": "Tests and results", "Treat and recover": "Treatment and support" }[g]}</h2>
          <ul className="border-b border-line">{topics.filter((t) => t.group === g).map((t) => <RowLink key={t.id} href={`/${s.slug}/${t.slug}`} title={t.title} text={t.summary} />)}</ul>
        </section>))}
    </div>
  );
}
