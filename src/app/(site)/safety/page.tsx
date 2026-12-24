import { PageHead, Prose, Urgent } from "@/components/ui";
import { BRAND } from "@/content/brand";
export const metadata = { title: "Clinical safety and AI limitations", description: "When to get urgent help, and the limits of AI in cancer care.", alternates: { canonical: "/safety" } };
export default function Page() {
  return (<><PageHead title="Clinical safety and AI limitations" crumbs={[["Home", "/"]]}>What to do in an emergency, and what this platform cannot do.</PageHead><Prose>
    <Urgent title={`Call ${BRAND.emergency} in Ghana, or go to a hospital, if you:`}><ul><li>have trouble breathing, collapse or bleed heavily</li><li>suddenly cannot pass urine</li><li>have new back pain with weak or numb legs, or lose control of your bladder or bowels</li><li>have a fever or feel very unwell during chemotherapy</li><li>feel you may harm yourself</li></ul></Urgent>
    <p>This list is waiting for clinical review. It does not cover every emergency. If in doubt, get help.</p><p>Outside Ghana, use your local emergency number. Messages here are not watched around the clock.</p>
    <h2>Limits of the AI</h2><ul><li>It works only from what you tell it. Missing or wrong details can lead to poor suggestions.</li><li>It can make mistakes, and it can sound sure when it is wrong.</li><li>It cannot examine you or confirm what a scan shows.</li><li>It must not be used to decide whether to delay care.</li></ul>
    <h2>How we reduce risk</h2><ul><li>A clinician reviews every assessment that needs medical judgement.</li><li>Urgent-care rules are fixed and approved by clinicians. The AI cannot change them.</li><li>AI notes and the doctor’s decision are both kept, so changes can be traced.</li><li>Medical pages show their sources and whether a clinician has approved them.</li></ul>
    <p>The AI features are not open yet. They will not open to patients until clinical safety testing is finished.</p>
  </Prose></>);
}
