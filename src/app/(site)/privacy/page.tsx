import Link from "next/link";
import { PageHead, Prose } from "@/components/ui";
export const metadata = { title: "Privacy and data protection", description: "What we collect, who can see it and the choices you have.", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (<><PageHead title="Privacy and data protection" crumbs={[["Home", "/"]]}>Draft for legal review. It describes how the test version works.</PageHead><Prose>
    <h2>What we collect now</h2><ul><li>Your name, email address and password. The password is scrambled and cannot be read back.</li><li>When you agreed to our terms and to the use of health data</li><li>Sign-ins and important changes to your account</li><li>Messages you send to support</li></ul><p>Please do not enter real medical details in the test version.</p>
    <h2>Who can see it</h2><p>You can. Staff see only what their job needs. Medical records can be opened only by you and by verified clinicians assigned to you. Administrators cannot open them. When staff open or try to open a record, it is logged, and the log cannot be edited through the platform.</p>
    <h2>Search and visitor numbers</h2><ul><li>Searches are never placed in the web address.</li><li>We count short, common search words without linking them to anyone. Anything that looks personal is thrown away.</li><li>We count page visits as daily totals, without cookies.</li><li>Google Analytics runs only if you allow it. Google is told the general area of the site, never the page or your search. It never runs in your account.</li></ul>
    <h2>Your choices</h2><p>You can download the information held in your account at any time. You can also ask us to correct or delete it through the <Link className="link" href="/contact">contact page</Link>.</p>
    <h2>The law</h2><p>The platform is designed with Ghana’s Data Protection Act, 2012 (Act 843) in mind. Organisations that process personal data in Ghana must register with the Data Protection Commission. That registration and a privacy impact assessment must be completed before any real patient data is accepted.</p>
  </Prose></>);
}
