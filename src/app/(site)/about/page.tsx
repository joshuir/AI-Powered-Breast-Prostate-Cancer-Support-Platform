import Link from "next/link";
import { PageHead, Prose } from "@/components/ui";
import { accountsOpen } from "@/db";
import { BRAND } from "@/content/brand";
export const metadata = { title: "About the platform", description: "Why the platform exists, who it is for and what is ready today.", alternates: { canonical: "/about" } };
export default function Page() {
  return (<><PageHead title="About the platform" crumbs={[["Home", "/"]]}>One secure place for people with breast or prostate concerns and the clinicians who look after them.</PageHead><Prose>
    <h2>Why it exists</h2><p>Across the WHO African Region, breast cancer is often found late. Reasons include missed early symptoms, delays in getting tests and referrals that lose contact with the patient. The WHO regional office sets this out in its <a className="link" href="https://afro.who.int/publications/evaluation-and-workup-suspected-breast-cancer-using-primary-health-care-approach" target="_blank" rel="noopener noreferrer">2026 guidance on suspected breast cancer</a>.</p><p>{BRAND.name} aims to help with the parts software can improve: clear information, organised records and follow-up that does not depend on memory.</p>
    <h2>What it covers</h2><p>Breast cancer and prostate cancer only. The system is built so that other cancers can be added later, with their own questions, sources and specialists.</p>
    <h2>Where it is today</h2><p>This is a test version. {accountsOpen ? "Health information, search and accounts work." : "Health information and search work. Accounts open once the database is connected."} Records, AI assessment, appointments and messaging are still being built. The platform has not been certified or approved as a medical device.</p>
    <h2>The name</h2><p>{BRAND.meaning} It is a working name and may change.</p><p><Link className="link" href="/contact">Contact the team</Link></p>
  </Prose></>);
}
