import Link from "next/link";
import { AiBox, AiTag, DoctorBox, DoctorTag, PageHead } from "@/components/ui";
export const metadata = { title: "How AI-assisted cancer assessment works", description: "What the AI prepares, what doctors decide and how every change is recorded.", alternates: { canonical: "/how-it-works" } };
const list = (xs: string[]) => <ul className="mt-5 space-y-3">{xs.map((x) => <li key={x} className="border-t border-line pt-3">{x}</li>)}</ul>;
export default function Page() {
  return (<>
    <PageHead title="How AI assessment works" crumbs={[["Home", "/"]]}>The AI prepares. A qualified doctor decides. You can always see which is which.</PageHead>
    <section className="wrap grid gap-6 pb-20 lg:grid-cols-2">
      <AiBox className="p-7 lg:p-9"><AiTag /><h2 className="mt-5 text-[1.7rem]">What the AI will do</h2>{list(["Ask about symptoms, one question at a time", "List risk factors and missing information", "Suggest questions to ask your doctor", "Explain medical words, with its sources", "Flag answers that may need urgent care"])}</AiBox>
      <DoctorBox className="p-7 lg:p-9"><DoctorTag>Decided by a doctor</DoctorTag><h2 className="mt-5 text-[1.7rem]">What only a clinician does</h2>{list(["Interpret scans and test results", "Confirm or rule out cancer", "Record a stage or grade", "Recommend treatment", "Approve the next step in your care"])}</DoctorBox>
    </section>
    <section className="bg-mist"><div className="wrap sect grid gap-10 lg:grid-cols-2 lg:gap-20"><h2>What the AI must never do</h2><ul className="space-y-4 text-lg">{["Tell you that you have cancer, or that you do not", "Give a percentage chance of cancer", "Prescribe medicine or tell you to stop a treatment", "Treat a scan as a final answer", "Promise an outcome"].map((x) => <li key={x} className="border-b border-line pb-4">{x}</li>)}</ul></div></section>
    <section className="wrap sect max-w-[1200px]"><h2>How the symptom check decides</h2>
      <p className="mt-4 max-w-[64ch] text-lg text-soft">Fixed rules decide how soon you should be seen. They are written from published referral guidelines: the NICE guideline on recognising and referring suspected cancer (NG12) and the WHO Guide to cancer early diagnosis, together with the NHS, WHO and US National Cancer Institute pages cited on every cancer page. The AI only explains the result in plain words.</p>
      <div className="mt-8 grid gap-5 md:grid-cols-3">{[["Guideline match", "Each result shows how closely your answers match those referral rules: strong, moderate, limited or none. It is not a percentage chance of cancer, because a short questionnaire cannot measure that."], ["Limits", "It only knows what you tell it. There is no examination and no test. The guidelines come mostly from UK and global data. The rules are still waiting for our clinicians' approval."], ["A doctor confirms", "Only a qualified doctor, with an examination and tests such as scans or a biopsy, can confirm or rule out cancer. Every saved check can be reviewed by your doctor."]].map(([t, d]) => <div key={t} className="rounded-box bg-mist p-6"><h3>{t}</h3><p className="mt-2 text-soft">{d}</p></div>)}</div>
      <p className="mt-8 max-w-[64ch] rounded-box border-[1.5px] border-deep p-5 font-semibold">AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link href="/assessment" className="btn btn-main">Start a symptom check</Link><a className="btn btn-line" href="https://www.nice.org.uk/guidance/ng12" target="_blank" rel="noopener noreferrer">NICE NG12</a><a className="btn btn-line" href="https://www.who.int/publications/i/item/9789241511940" target="_blank" rel="noopener noreferrer">WHO early diagnosis guide</a></div>
    </section>
  </>);
}
