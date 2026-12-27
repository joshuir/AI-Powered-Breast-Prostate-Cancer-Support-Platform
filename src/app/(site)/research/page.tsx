import { Research } from "@/components/research";
import { AiDisclaimer } from "@/components/disclaimer";
import { PageHead } from "@/components/ui";
import { aiReady } from "@/server/ai";
import { ASPECTS, cancerList } from "@/server/evidence";
export const metadata = { title: "Cancer research: evidence reports, comparisons and statistics", description: "Reports from peer-reviewed journals, WHO, IARC and the US National Cancer Institute, with references, statistics for Ghana and clear notes on what is uncertain.", alternates: { canonical: "/research" } };
export const maxDuration = 60;
export default async function Page() {
  const list = [...await cancerList()].sort((a, b) => a.title.localeCompare(b.title));
  return (<><PageHead title="Cancer research" crumbs={[["Home", "/"]]}>Ask a question and get a report from peer-reviewed studies and official statistics, with every source shown.</PageHead>
    <div className="wrap pb-24"><AiDisclaimer className="mb-8 max-w-[820px]" /><Research cancers={list.map((c) => [c.slug, c.title])} aspects={Object.entries(ASPECTS).map(([k, v]) => [k, v.label])} aiOn={aiReady()} /></div></>);
}
