import { Assessment } from "@/components/assessment";
import { eq } from "drizzle-orm";
import { dataOpen, db } from "@/db";
import { profiles } from "@/db/schema";
import { RISKS, type Answers } from "@/content/assessment";
import type { Health } from "@/content/records";
import { open } from "@/server/auth/crypto";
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
  let known: Partial<Answers> | undefined;
  if (signedIn && s!.user.role === "PATIENT" && dataOpen) { // start from what the patient already told us
    const [p] = await db.select().from(profiles).where(eq(profiles.userId, s!.user.id));
    let h: Partial<Health> = {}; if (p?.health) { try { h = JSON.parse(open(p.health)); } catch { h = {}; } }
    const age = p?.dateOfBirth ? Math.floor((Date.now() - Date.parse(p.dateOfBirth)) / 31_557_600_000) : 0;
    known = { ...(age >= 16 && age <= 110 ? { age } : {}), ...(p?.sex ? { sex: p.sex as Answers["sex"] } : {}), ...(RISKS.smoking.some(([v]) => v === h.smoking) ? { smoking: h.smoking as Answers["smoking"] } : {}), ...(RISKS.alcohol.some(([v]) => v === h.alcohol) ? { alcohol: h.alcohol as Answers["alcohol"] } : {}) };
  }
  return (<>
    <PageHead title="Symptom check" crumbs={[["Home", "/"]]}>Answer a few questions to find out how soon you should be seen, and why. It takes about five minutes.</PageHead>
    <div className="wrap pb-24"><AiDisclaimer className="mx-auto mb-8 max-w-4xl" /><Assessment sources={sources} signedIn={signedIn} patient={signedIn && s!.user.role === "PATIENT"} aiOn={aiReady()} known={known} /></div>
  </>);
}
