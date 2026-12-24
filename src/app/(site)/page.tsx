import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { AiBox, AiTag, DoctorBox, DoctorTag, JsonLd, RowLink, abs } from "@/components/ui";
import { accountsOpen } from "@/db";
import { BRAND } from "@/content/brand";
import { getFaqs, getItems, getSpecialties } from "@/server/content";

const START: Record<string, [string, string][]> = {
  "breast-cancer": [["Symptoms and warning signs", "symptoms"], ["How it is diagnosed", "diagnosis"], ["Treatment options", "treatment"]],
  "prostate-cancer": [["Symptoms and warning signs", "symptoms"], ["The PSA test and its limits", "psa-test"], ["Treatment options", "treatment"]],
};
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [specs, faqs] = await Promise.all([getSpecialties(), getFaqs()]);
  const people = [...new Set((await Promise.all(specs.map((s) => getItems(s.id)))).flat().filter((i) => i.kind === "practitioner_type").map((i) => i.label))];
  return (
    <>
      <JsonLd data={{ "@type": "Organization", name: BRAND.name, url: abs("/"), description: BRAND.tagline, areaServed: BRAND.country }} />
      <JsonLd data={{ "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} />

      <section className="wrap grid items-center gap-12 pb-20 pt-10 lg:min-h-[calc(100dvh-112px)] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-14">
        <div>
          <h1 className="enter">Breast and prostate cancer care, connected</h1>
          <p className="enter mt-6 max-w-[46ch] text-xl text-soft" style={{ "--i": 1 } as React.CSSProperties}>For patients and specialists in Ghana. AI helps organise your symptoms and records. A qualified doctor makes every medical decision.</p>
          <div className="enter mt-8 flex flex-col gap-3 sm:flex-row" style={{ "--i": 2 } as React.CSSProperties}><Link href="/register" className="btn btn-main">Create an account</Link><Link href="#centres" className="btn btn-line">Read about symptoms</Link></div>
        </div>
        <div className="rounded-[28px] bg-mist p-4 sm:p-7" role="group" aria-label="Example of how AI notes are checked by a doctor">
          <p className="enter mb-4 text-[15px] font-semibold text-soft" style={{ "--i": 2 } as React.CSSProperties}>Example with a made-up patient</p>
          <div className="enter ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand p-4 text-white" style={{ "--i": 3 } as React.CSSProperties}>I found a lump in my left breast three weeks ago. It does not hurt.</div>
          <div className="enter mt-4" style={{ "--i": 5 } as React.CSSProperties}><AiBox><AiTag /><p className="mt-3">Painless lump, left breast, three weeks. Family history not given. <span className="strike">Routine appointment suggested.</span></p></AiBox></div>
          <div className="enter mt-4" style={{ "--i": 9 } as React.CSSProperties}><DoctorBox><DoctorTag>Checked by a breast specialist</DoctorTag><p className="mt-3">Changed to an <strong>urgent</strong> appointment. Please bring any earlier scans, and ask your family about breast or ovarian cancer.</p></DoctorBox></div>
        </div>
      </section>

      <section id="centres" className="grid md:grid-cols-2">
        <h2 className="sr-only">Breast and prostate cancer information</h2>
        {specs.map((s) => (
          <div key={s.id} className={`theme-${s.theme} centre-half relative overflow-hidden py-16 lg:py-24`} style={{ background: "var(--tint)", color: "var(--dark)" }}>
            <div className="relative max-w-[500px]">
              <h3 className="text-[clamp(1.7rem,1.3rem+1.5vw,2.5rem)]">{s.centreName}</h3>
              <p className="mt-4 max-w-[36ch] text-lg">{s.intro}</p>
              <ul className="mt-8 [&_.row]:border-current/20">{(START[s.slug] ?? []).map(([t, h]) => <RowLink key={h} href={`/${s.slug}/${h}`} title={t} />)}</ul>
              <Link href={`/${s.slug}`} className="btn btn-main mt-6">See all {s.name.toLowerCase()} topics</Link>
            </div>
          </div>))}
      </section>

      <section className="sect wrap">
        <div className="max-w-[60ch]"><h2>How an assessment moves from you to a doctor</h2><p className="mt-4 text-lg text-soft">Dashed boxes are always AI. Solid boxes are always a named health professional. The assessment opens after doctors have checked and approved it.</p></div>
        <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {([["You describe", "Answer questions in your own words. Each one depends on your last answer.", false], ["AI prepares notes", "It lists symptoms, risk factors and what is missing. It never says you have cancer.", true], ["A doctor reviews", "They read your answers and records, and correct the AI where needed.", false], ["You get a plan", "Your doctor explains the next step: an appointment, a test or a referral.", false]] as const).map(([t, d, ai], i) => (
            <li key={t} className={`rounded-box border-[1.5px] p-6 ${ai ? "border-dashed border-brand/60" : i ? "border-deep" : "border-transparent bg-mist"}`}><span className="font-head text-3xl font-semibold text-brand">{i + 1}</span><h3 className="mt-6">{t}</h3><p className="mt-2 text-soft">{d}</p></li>))}
        </ol>
        <Link href="/how-it-works" className="link mt-8 inline-flex min-h-11 items-center gap-2">What the AI can and cannot do <ArrowRight className="arrow size-4" aria-hidden /></Link>
      </section>

      <section className="bg-deep text-white">
        <div className="wrap sect grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div><h2>Specialists checked before they see patients</h2><p className="mt-4 max-w-[48ch] text-lg text-white/80">Every clinician’s professional registration is confirmed by a clinical administrator. No specialists have joined yet, so no profiles are shown.</p><Link href="/professionals" className="btn mt-8 bg-sky text-ink hover:bg-white">See how doctors join</Link></div>
          <ul className="grid content-start sm:grid-cols-2 sm:gap-x-10">{people.map((p) => <li key={p} className="border-t border-white/20 py-4 font-head text-lg">{p}</li>)}</ul>
        </div>
      </section>

      <section className="sect wrap grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div><h2>Appointments and records in one place</h2><p className="mt-4 max-w-[50ch] text-lg text-soft">You will be able to book online or in-person visits, keep scans and reports together, and message your assigned doctor. These tools are being built and tested with made-up patients first.</p></div>
        <ul className="border-b border-line">{[["Patient and staff accounts", accountsOpen], ["Sourced health information and search", true], ["Medical records and assigned doctors", false], ["AI-assisted symptom assessment", false], ["Appointments and secure messages", false]].map(([t, ready]) => <li key={t as string} className="row"><span className="font-semibold">{t}</span><span className={`tag ${ready ? "bg-sky text-ink" : "bg-mist text-soft"}`}>{ready ? "Ready to test" : "Coming later"}</span></li>)}</ul>
      </section>

      <section id="questions" className="bg-mist">
        <div className="wrap sect grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <h2>Common questions</h2>
          <div className="border-b border-line">{faqs.map((f) => <details key={f.id} className="group border-t border-line"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{f.question}<span aria-hidden className="text-2xl font-normal text-brand transition-transform group-open:rotate-45">+</span></summary><p className="max-w-[62ch] pb-5">{f.answer}</p></details>)}</div>
        </div>
      </section>

      <section className="sect wrap flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end"><div><h2>Help with the platform</h2><p className="mt-4 max-w-[52ch] text-lg text-soft">Ask about your account or working with us. The support team cannot give medical advice.</p></div><Link href="/contact" className="btn btn-main">Send a message</Link></section>
    </>
  );
}
