import { HospitalFinder } from "@/components/hospitals";
import { PageHead } from "@/components/ui";
import { CENTRES } from "@/content/centres";
export const metadata = { title: "Find a hospital near you", description: "Find nearby hospitals, clinics, emergency departments and cancer treatment centres in Ghana, with directions.", alternates: { canonical: "/hospitals" } };
export default function Page() {
  return (<>
    <PageHead title="Find a hospital near you" crumbs={[["Home", "/"]]}>Nearby hospitals, clinics and emergency departments, and Ghana&apos;s cancer treatment centres, with directions.</PageHead>
    <div className="wrap pb-24"><HospitalFinder centres={CENTRES} /></div>
  </>);
}
