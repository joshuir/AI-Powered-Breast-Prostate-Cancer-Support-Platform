import { FullSearch } from "@/components/search";
import { PageHead } from "@/components/ui";
import { getSpecialties } from "@/server/content";
export const metadata = { title: "Search", robots: { index: false } };
export default async function Page() {
  const s = await getSpecialties();
  return <><PageHead title="Search" /><div className="wrap min-h-[50vh] pb-24"><FullSearch specialties={s.map(({ slug, name }) => ({ slug, name }))} /></div></>;
}
