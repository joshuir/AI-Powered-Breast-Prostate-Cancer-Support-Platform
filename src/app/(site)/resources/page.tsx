import { asc } from "drizzle-orm";
import { db } from "@/db";
import { glossary, sources } from "@/db/schema";
import { PageHead, RowLink } from "@/components/ui";
import { getSpecialties, getTopics } from "@/server/content";
export const metadata = { title: "Cancer resources and sources", description: "All topics, medical words explained and the sources behind them.", alternates: { canonical: "/resources" } };
export default async function Page() {
  const [specs, words, src] = await Promise.all([getSpecialties(), db.select().from(glossary).orderBy(asc(glossary.term)), db.select().from(sources).orderBy(asc(sources.organisation), asc(sources.title))]);
  const topics = await Promise.all(specs.map((s) => getTopics(s.id)));
  const orgs = [...new Set(src.map((s) => s.organisation))];
  return (<>
    <PageHead title="Health education and resources" crumbs={[["Home", "/"]]}>Every topic we cover, the medical words you may hear, and where our information comes from.</PageHead>
    <section className="wrap grid gap-12 pb-20 md:grid-cols-2 lg:gap-20">{specs.map((s, i) => <div key={s.id} className={`theme-${s.theme}`}><h2 className="mb-5" style={{ color: "var(--accent)" }}>{s.name}</h2><ul className="border-b border-line">{topics[i].map((t) => <RowLink key={t.id} href={`/${s.slug}/${t.slug}`} title={t.title} />)}</ul></div>)}</section>
    <section className="bg-mist"><div className="wrap sect grid gap-8 lg:grid-cols-2 lg:items-end"><div><h2>Medical words explained</h2><p className="mt-4 max-w-[52ch] text-lg text-soft">{words.length} cancer words in plain language, sorted A to Z and by category.</p></div><div className="flex flex-wrap gap-3 lg:justify-end"><a href="/dictionary" className="btn btn-main">Open the dictionary</a><a href="/knowledge" className="btn btn-line">Browse cancer types</a></div></div></section>
    <section className="wrap sect"><h2>Where our information comes from</h2><p className="mt-4 max-w-[60ch] text-lg text-soft">These organisations have not reviewed or endorsed this website.</p><div className="mt-10 grid gap-x-16 gap-y-10 md:grid-cols-2">{orgs.map((o) => <div key={o}><h3>{o}</h3><ul className="mt-2 space-y-1">{src.filter((s) => s.organisation === o).map((s) => <li key={s.id}><a className="link inline-block py-1 font-normal" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></div>)}</div></section>
  </>);
}
