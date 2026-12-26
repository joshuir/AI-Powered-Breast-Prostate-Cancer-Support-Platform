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
      {/* The words and the drawing each have their own column, so they can never cover each other. */}
      <header className="overflow-hidden" style={{ background: "var(--tint)", color: "var(--dark)" }}>
        <div className="wrap grid items-center gap-x-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-16">
          <div className="pt-12 md:py-20 lg:py-24"><Crumbs items={[["Home", "/"]]} here={s.name} /><h1 className="max-w-[10ch]">{s.centreName}</h1><p className="mt-5 max-w-[36ch] text-xl">{s.intro}</p></div>
          <Art theme={s.theme} className="-mb-24 mt-10 w-[min(100%,300px)] justify-self-end opacity-60 md:my-10 md:w-full md:max-w-[460px]" />
        </div>
      </header>
      {["Understand", "Find out", "Treat and recover"].map((g) => (
        <section key={g} className="wrap grid gap-6 border-line py-14 not-last:border-b lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-20">
          <h2>{{ "Understand": "Symptoms and risk", "Find out": "Tests and results", "Treat and recover": "Treatment and support" }[g]}</h2>
          <ul className="border-b border-line">{topics.filter((t) => t.group === g).map((t) => <RowLink key={t.id} href={`/${s.slug}/${t.slug}`} title={t.title} text={t.summary} />)}</ul>
        </section>))}
    </div>
  );
}
