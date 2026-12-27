import Link from "next/link";
import { Chat } from "@/components/assistant";
import { AiDisclaimer } from "@/components/disclaimer";
import { PageHead } from "@/components/ui";
import { aiReady } from "@/server/ai";
import { current } from "@/server/auth/current";
export const metadata = { title: "Ask about cancer", description: "Ask a question about cancer symptoms, tests, treatments or medical words, and get an answer from sourced pages.", alternates: { canonical: "/assistant" } };
export default async function Page() {
  const s = await current();
  return (<><PageHead title="Ask about cancer" crumbs={[["Home", "/"]]}>Answers come from our sourced pages, with the sources shown.</PageHead>
    <div className="wrap grid gap-10 pb-24 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0"><AiDisclaimer className="mb-5" /><section aria-label="Conversation" className="overflow-hidden rounded-box ring-1 ring-line"><Chat patient={s?.stage === "READY" && s.user.role === "PATIENT"} tall /></section></div>
      <aside className="space-y-7"><div><h2 className="text-xl">How it answers</h2><p className="mt-2 text-soft">{aiReady() ? "An AI writes the answer using only our own pages, and shows which sources it used. If its answer breaks our safety rules, you see the page itself instead." : "It finds the right passage on our own pages and shows it word for word, with its sources."}</p></div>
        <div><h2 className="text-xl">What it will not do</h2><p className="mt-2 text-soft">It does not diagnose, give your chances, or advise on medicine doses. For danger signs it always tells you to call 112.</p></div>
        <div><h2 className="text-xl">Your privacy</h2><p className="mt-2 text-soft">We do not save your questions. Please leave out names and phone numbers. <Link className="link" href="/privacy">Privacy</Link></p></div></aside>
    </div></>);
}
