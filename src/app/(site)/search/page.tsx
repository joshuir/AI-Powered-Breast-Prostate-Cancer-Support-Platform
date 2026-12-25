import { FullSearch } from "@/components/search";
import { PageHead } from "@/components/ui";
import { SYSTEMS } from "@/content/cancers";
import { getSpecialties } from "@/server/content";
export const metadata = { title: "Search cancer information", robots: { index: false } };
export default async function Page() {
  const s = await getSpecialties();
  return <><PageHead title="Search" crumbs={[["Home", "/"]]}>Ask in your own words. Results come only from our sourced pages, and research links open trusted databases.</PageHead><div className="wrap min-h-[50vh] pb-24"><FullSearch specialties={s.map(({ slug, name }) => ({ slug, name }))} systems={SYSTEMS.filter((x) => x !== "General")} /></div></>;
}
