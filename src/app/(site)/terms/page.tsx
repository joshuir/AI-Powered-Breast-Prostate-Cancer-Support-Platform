import { PageHead, Prose } from "@/components/ui";
export const metadata = { title: "Terms of service", description: "The rules for using the platform.", alternates: { canonical: "/terms" } };
export default function Page() {
  return (<><PageHead title="Terms of service" crumbs={[["Home", "/"]]}>Draft for legal review.</PageHead><Prose>
    <h2>What this service is</h2><p>A test version of a cancer information and care platform. It gives general information. It does not diagnose, treat or replace a qualified health professional.</p>
    <h2>Not for emergencies</h2><p>Do not use it for urgent help. Call your local emergency number or go to a hospital.</p>
    <h2>Your account</h2><ul><li>Give correct contact details and keep your password private.</li><li>Use only your own account.</li><li>Use made-up medical details while this is a test version.</li></ul>
    <h2>What is not allowed</h2><ul><li>Trying to reach another person’s information</li><li>Disrupting the service or testing its security without written permission</li><li>Presenting AI text as a doctor’s opinion</li></ul>
    <h2>Changes</h2><p>These terms will change before launch. You will be asked to agree again if a change affects you.</p>
  </Prose></>);
}
