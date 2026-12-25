import { Assessment } from "@/components/assessment";
import { PageHead } from "@/components/ui";
import { AiDisclaimer } from "@/components/disclaimer";
import { SOURCES } from "@/content/sources";
import { current } from "@/server/auth/current";
import { aiReady } from "@/server/ai";

export const metadata = { title: "Symptom check: how soon should I be seen?", description: "A careful, step-by-step check of symptoms that may need a doctor, with sourced explanations. It never diagnoses.", alternates: { canonical: "/assessment" } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const s = await current();
  const signedIn = s?.stage === "READY", sources = Object.fromEntries(SOURCES.map((x) => [x.key, { organisation: x.organisation, title: x.title, url: x.url }]));
  return (<>
    <PageHead title="Symptom check" crumbs={[["Home", "/"]]}>Answer a few questions to find out how soon you should be seen, and why. It takes about five minutes.</PageHead>
    <div className="wrap pb-24"><AiDisclaimer className="mx-auto mb-8 max-w-4xl" /><Assessment sources={sources} signedIn={signedIn} patient={signedIn && s!.user.role === "PATIENT"} aiOn={aiReady()} /></div>
  </>);
}
