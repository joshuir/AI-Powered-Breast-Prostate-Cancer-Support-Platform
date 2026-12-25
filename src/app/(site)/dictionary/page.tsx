import { JsonLd, PageHead, abs } from "@/components/ui";
import { Dictionary } from "@/components/knowledge";
import { CATEGORIES } from "@/content/dictionary";
import { getTerms } from "@/server/knowledge";

export const metadata = { title: "Cancer dictionary: medical words explained", description: "Plain-language meanings of cancer words, from biopsy and staging to immunotherapy, with sources.", alternates: { canonical: "/dictionary" } };

export default async function Page() {
  const terms = await getTerms();
  const cats = [...CATEGORIES, "General"].filter((c) => terms.some((t) => t.category === c));
  return (<>
    <JsonLd data={{ "@type": "DefinedTermSet", name: "Cancer dictionary", url: abs("/dictionary"), hasDefinedTerm: terms.map((t) => ({ "@type": "DefinedTerm", name: t.term, description: t.meaning, url: abs(`/dictionary/${t.slug}`) })) }} />
    <PageHead title="Cancer dictionary" crumbs={[["Home", "/"], ["Knowledge Centre", "/knowledge"]]}>{terms.length} words you may hear from a doctor or read in a report, explained in plain language.</PageHead>
    <div className="wrap pb-24"><Dictionary terms={terms} categories={cats} /></div>
  </>);
}
