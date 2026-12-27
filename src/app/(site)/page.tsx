import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { ArrowRight, ArrowUpRight, BookOpenText, Books, Heartbeat, Stethoscope } from "@phosphor-icons/react/dist/ssr";
import { HeroField } from "@/components/hero-field";
import { ChatText, ClipboardText, Robot, UserCircleCheck } from "@phosphor-icons/react/dist/ssr";

const STEP_ICONS = [ChatText, Robot, UserCircleCheck, ClipboardText];
function StepIcon({ i }: { i: number }) { const I = STEP_ICONS[i]; return <span aria-hidden className={`grid size-12 place-items-center rounded-full ${i === 1 ? "bg-mist text-brand" : "bg-deep text-white"}`}><I weight="duotone" className="size-6" /></span>; }
import { SearchBox } from "@/components/search";
import { db } from "@/db";
import { articles, glossary, sources } from "@/db/schema";
import { directory } from "@/server/booking";
import { AiBox, AiTag, DoctorBox, DoctorTag, JsonLd, RowLink, abs } from "@/components/ui";
import { accountsOpen } from "@/db";
import { BRAND } from "@/content/brand";
import { settings } from "@/server/cms";
import { getFaqs, getItems, getSpecialties } from "@/server/content";

const START: Record<string, [string, string][]> = {
  "breast-cancer": [["Symptoms and warning signs", "symptoms"], ["How it is diagnosed", "diagnosis"], ["Treatment options", "treatment"]],
  "prostate-cancer": [["Symptoms and warning signs", "symptoms"], ["The PSA test and its limits", "psa-test"], ["Treatment options", "treatment"]],
};
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [site, specs, faqs, cancers, terms, refs, docs] = await Promise.all([settings(), getSpecialties(), getFaqs(), db.$count(articles, and(eq(articles.kind, "cancer"), eq(articles.hidden, false))), db.$count(glossary, eq(glossary.hidden, false)), db.$count(sources), directory()]);
  const stats = { cancers, terms, sources: refs };
  const people = [...new Set((await Promise.all(specs.map((s) => getItems(s.id)))).flat().filter((i) => i.kind === "practitioner_type").map((i) => i.label))];
  return (
    <>
      <JsonLd data={{ "@type": "Organization", name: BRAND.name, url: abs("/"), description: BRAND.tagline, areaServed: BRAND.country }} />
      <JsonLd data={{ "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} />

      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-deep text-white">
        <div aria-hidden className="kc-grid absolute inset-0 -z-10" />
        <div className="absolute inset-0 -z-10"><HeroField /></div>
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,13,20,.15)_0%,rgba(10,13,20,.55)_45%,#0a0d14_100%)] lg:bg-[linear-gradient(90deg,#0a0d14_0%,rgba(10,13,20,.88)_36%,rgba(10,13,20,0)_68%)]" />
        <div className="wrap pointer-events-none flex min-h-[calc(100dvh-72px)] flex-col justify-end gap-10 pb-10 pt-[300px] sm:pt-[340px] lg:justify-center lg:py-24">
          <div className="pointer-events-auto max-w-[860px]">
            <p className="enter flex items-center gap-2.5 text-[15px] font-semibold text-sky"><span aria-hidden className="relative flex size-2.5"><span className="absolute inset-0 rounded-full bg-sky motion-safe:animate-ping" /><span className="relative size-2.5 rounded-full bg-sky" /></span>Cancer information and care for Ghana</p>
            <h1 id="hero-title" className="enter mt-5 text-[clamp(2.7rem,1.5rem+4.2vw,4.9rem)] leading-[0.98]" style={{ "--i": 1 } as React.CSSProperties}>{site["hero.title"]}<br /><span className="text-sky">{site["hero.accent"]}</span></h1>
            <p className="enter mt-6 max-w-[42ch] text-lg text-white/80 sm:text-xl" style={{ "--i": 2 } as React.CSSProperties}>{site["hero.text"] || `Sourced answers on ${stats.cancers} cancers, a symptom check that knows when to send you to a doctor, and specialists you can book.`}</p>
            <div className="enter mt-8 max-w-[560px]" style={{ "--i": 3 } as React.CSSProperties}><SearchBox dark placeholder="Search a cancer, symptom, test or word" /></div>
          </div>
          <nav aria-label="Start here" className="enter pointer-events-auto grid grid-cols-2 gap-px overflow-hidden rounded-box bg-white/12 ring-1 ring-white/12 backdrop-blur-md lg:max-w-[920px] lg:grid-cols-4" style={{ "--i": 4 } as React.CSSProperties}>
            {([["Knowledge Centre", `${stats.cancers} cancer types`, "/knowledge", Books], ["Symptom check", "Guidance in minutes", "/assessment", Heartbeat], ["Find a specialist", "Online or in person", "/specialists", Stethoscope], ["Dictionary", `${stats.terms} medical words`, "/dictionary", BookOpenText]] as const).map(([t, d, h, Icon]) => (
              <Link key={h} href={h} className="group flex min-h-[104px] flex-col justify-between gap-3 bg-deep/70 p-4 transition-colors hover:bg-white/10 sm:p-5">
                <span className="flex items-center justify-between"><Icon weight="duotone" className="size-7 text-sky" aria-hidden /><ArrowUpRight className="size-5 text-white/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" aria-hidden /></span>
                <span><strong className="block font-head text-[1.05rem]">{t}</strong><span className="text-[14px] text-white/65">{d}</span></span>
              </Link>))}
          </nav>
          <p className="pointer-events-auto text-[14px] text-white/60">Not for emergencies. In Ghana call <a href="tel:112" className="font-semibold text-white underline underline-offset-4">112</a>. Every page cites {stats.sources} sources including WHO, IARC and the NHS.</p>
        </div>
      </section>

      <section id="centres" className="wrap grid grid-cols-[minmax(0,1fr)] gap-8 pt-16 md:grid-cols-2 lg:gap-10 lg:pt-24">
        <h2 className="sr-only">Breast and prostate cancer information</h2>
        {specs.map((s) => (
          <div key={s.id} className={`theme-${s.theme} flex min-w-0 flex-col rounded-box p-7 sm:p-9 lg:p-12`} style={{ background: "var(--tint)", color: "var(--dark)" }}>
            <div className="flex flex-1 flex-col">
              <h3 className="text-[clamp(1.7rem,1.3rem+1.5vw,2.5rem)]">{s.centreName}</h3>
              <p className="mt-4 max-w-[36ch] text-lg">{s.intro}</p>
              <ul className="mb-8 mt-8 [&_.row]:border-current/20">{(START[s.slug] ?? []).map(([t, h]) => <RowLink key={h} href={`/${s.slug}/${h}`} title={t} />)}</ul>
              <Link href={`/${s.slug}`} className="btn btn-main mt-auto self-start">See all {s.name.toLowerCase()} topics</Link>
            </div>
          </div>))}
      </section>

      <section className="sect wrap">
        <div className="max-w-[60ch]"><h2>How an assessment moves from you to a doctor</h2><p className="mt-4 text-lg text-soft">Dashed boxes are always AI. Solid boxes are always a named health professional. Its safety rules are written from medical guidance and are waiting for clinical approval.</p></div>
        <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {([["You describe", "Answer questions in your own words. Each one depends on your last answer.", false], ["AI prepares notes", "It lists symptoms, risk factors and what is missing. It never says you have cancer.", true], ["A doctor reviews", "They read your answers and records, and correct the AI where needed.", false], ["You get a plan", "Your doctor explains the next step: an appointment, a test or a referral.", false]] as const).map(([t, d, ai], i) => (
            <li key={t} className={`rounded-box border-[1.5px] p-6 ${ai ? "border-dashed border-brand/60" : i ? "border-deep" : "border-transparent bg-mist"}`}><StepIcon i={i} /><h3 className="mt-6">{t}</h3><p className="mt-2 text-soft">{d}</p></li>))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-6"><Link href="/assessment" className="btn btn-main">Start a symptom check</Link><Link href="/how-it-works" className="link inline-flex min-h-11 items-center gap-2">What the AI can and cannot do <ArrowRight className="arrow size-4" aria-hidden /></Link></div>
      </section>

      <section className="bg-deep text-white">
        <div className="wrap sect grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div><h2>Specialists checked before they see patients</h2><p className="mt-4 max-w-[48ch] text-lg text-white/80">Every clinician’s professional registration is confirmed by a clinical administrator before their profile appears. {docs.length ? `${docs.length} specialist${docs.length > 1 ? "s" : ""} can be booked now, online or in person.` : "Profiles appear here as specialists join."}</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/specialists" className="btn bg-sky text-ink hover:bg-white">Find a specialist</Link><Link href="/professionals" className="btn bg-white/10 text-white hover:bg-white/20">How doctors join</Link></div></div>
          <ul className="grid content-start sm:grid-cols-2 sm:gap-x-10">{people.map((p) => <li key={p} className="border-t border-white/20 py-4 font-head text-lg">{p}</li>)}</ul>
        </div>
      </section>

      <section className="sect wrap grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div><h2>Your care in one secure place</h2><p className="mt-4 max-w-[50ch] text-lg text-soft">A patient account keeps your symptom checks, scans and reports, appointments and your doctor&apos;s notes together. Only you and the clinicians you share with can open them, and every look is logged.</p><Link href={accountsOpen ? "/register" : "/how-it-works"} className="btn btn-main mt-8">{accountsOpen ? "Create a patient account" : "How it works"}</Link></div>
        <ul className="border-b border-line">{[["Book, move or cancel appointments", "/specialists"], ["Keep scans and reports, encrypted", "/privacy"], ["See your doctor's reviews and notes", "/how-it-works"], ["Reminders before every visit", "/specialists"], ["Download all your information", "/privacy"]].map(([t, h]) => <li key={t}><Link href={h} className="row group font-semibold">{t}<ArrowRight className="arrow size-5 text-brand" aria-hidden /></Link></li>)}</ul>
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
