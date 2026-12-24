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
    <section className="wrap sect max-w-[1200px]"><h2>When it opens</h2><p className="mt-4 max-w-[62ch] text-lg text-soft">The assessment is not open yet. Before patients can use it, clinicians must approve the questions and the urgent-care rules, and test it with made-up cases. Regulators may also need to assess it.</p><Link href="/safety" className="btn btn-main mt-8">Read the safety rules</Link></section>
  </>);
}
