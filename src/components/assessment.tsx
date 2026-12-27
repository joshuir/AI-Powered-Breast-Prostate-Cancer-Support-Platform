"use client";
import Link from "next/link";
import { Confidence } from "./disclaimer";
import { checkSymptoms } from "@/app/actions";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowSquareOut, CheckCircle, FirstAid, Printer, Robot, Siren, Stethoscope, Warning } from "@phosphor-icons/react";
import { AREAS, DURATIONS, EMERGENCIES, RISKS, SYMPTOMS, URGENCY, type Answers, type Duration, type Sex, type Urgency } from "@/content/assessment";

type Src = Record<string, { organisation: string; title: string; url: string }>;
type Result = { id?: string; saved: boolean; urgency: Urgency; mode: "ai" | "practice"; at: string;
  engine: { investigate: { slug: string; name: string; why: string }[]; tests: string[]; specialists: string[]; confidence: { level: "strong" | "moderate" | "limited" | "none"; label: string; meaning: string }; limitations: string[] };
  text: { summary: string; warningSigns: { sign: string; explanation: string }[]; possibleCauses: { name: string; kind: string; explanation: string }[]; riskFactors: { factor: string; explanation: string }[]; toInvestigate: { condition: string; why: string }[]; nextSteps: string[]; urgentSigns: string[]; questions: string[]; cite: string[] } };

const STEPS = ["Before you start", "Emergency signs", "About you", "Your symptoms", "Symptom details", "Health background", "In your own words"];
const TONE: Record<Urgency, string> = { EMERGENCY: "bg-alert text-white", URGENT: "bg-deep text-white", SOON: "bg-brand text-white", ROUTINE: "bg-mist text-ink" };

function Choice({ name, value, checked, onChange, children, type = "radio" }: { name: string; value: string; checked: boolean; onChange: () => void; children: React.ReactNode; type?: "radio" | "checkbox" }) {
  return <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-ctl border-[1.5px] px-4 py-2.5 transition-colors ${checked ? "border-brand bg-[#eef4ff]" : "border-line hover:border-ink"}`}><input type={type} name={name} value={value} checked={checked} onChange={onChange} className="size-5 shrink-0 accent-brand" /><span>{children}</span></label>;
}

export function Assessment({ sources, signedIn, patient, aiOn, known }: { sources: Src; signedIn: boolean; patient: boolean; aiOn: boolean; known?: Partial<Answers> }) {
  const [step, setStep] = useState(0), [agree, setAgree] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [result, setResult] = useState<Result | null>(null);
  const [a, setA] = useState<Answers>({ age: 0, sex: "not_said", symptoms: [], emergencies: [], smoking: "never", alcohol: "none", family: [], conditions: [], story: "", ...known });
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus(); }, [step, result]);
  const set = (p: Partial<Answers>) => setA((x) => ({ ...x, ...p }));
  const toggle = (k: "emergencies" | "family" | "conditions", v: string) => set({ [k]: a[k].includes(v) ? a[k].filter((x) => x !== v) : [...a[k], v] } as Partial<Answers>);
  const hasSym = (id: string) => a.symptoms.some((s) => s.id === id);
  const flipSym = (id: string) => set({ symptoms: hasSym(id) ? a.symptoms.filter((s) => s.id !== id) : [...a.symptoms, { id, duration: "weeks", worse: false }] });
  const setSym = (id: string, p: Partial<{ duration: Duration; worse: boolean }>) => set({ symptoms: a.symptoms.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const visible = SYMPTOMS.filter((s) => !(s.female && a.sex === "male") && !(s.male && a.sex === "female") && !(s.id === "postmeno_bleeding" && a.menopause === false));

  const next = () => {
    setErr("");
    if (step === 0 && !agree) return setErr("Please tick the box to show you understand this is not a diagnosis.");
    if (step === 2 && (!a.age || a.age < 16 || a.age > 110)) return setErr(a.age && a.age < 16 ? "This check is for people aged 16 and over. For a child, please see a health worker." : "Enter your age in years.");
    if (step === 3 && a.symptoms.length === 0) { setStep(5); return; }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => { setErr(""); setStep((s) => (s === 5 && a.symptoms.length === 0 ? 3 : Math.max(0, s - 1))); };
  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const r = await checkSymptoms(a);
      if (r.result) setResult(r.result); else setErr(r.error ?? "Something went wrong. Please try again.");
    } catch { setErr("The check could not be completed. Check your connection and try again. If you are worried, see a health worker."); }
    setBusy(false);
  };

  if (result) return <ResultView r={result} sources={sources} signedIn={signedIn} patient={patient} restart={() => { setResult(null); setStep(0); setAgree(false); setA({ age: 0, sex: "not_said", symptoms: [], emergencies: [], smoking: "never", alcohol: "none", family: [], conditions: [], story: "", ...known }); }} head={head} />;

  const emergency = step === 1 && a.emergencies.length > 0;
  return (
    <div className="mx-auto max-w-3xl">
      <ol className="mb-8 flex gap-1.5" aria-label="Progress">{STEPS.map((t, i) => <li key={t} aria-current={i === step ? "step" : undefined} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`}><span className="sr-only">{t}{i < step ? " (done)" : ""}</span></li>)}</ol>
      <p className="text-[15px] font-semibold text-soft">Step {step + 1} of {STEPS.length}</p>
      <h2 ref={head} tabIndex={-1} className="mt-1 text-[clamp(1.7rem,1.3rem+1.5vw,2.4rem)] outline-none">{STEPS[step]}</h2>

      <div className="mt-8 space-y-6">
        {step === 0 && <>
          <ul className="space-y-3 text-lg">{["It asks about symptoms, your health and your background, one step at a time.", "Fixed safety rules decide how soon you should be seen. They were written from medical guidance and are waiting for clinical approval.", aiOn ? "An AI then explains the result in plain words, using only our sourced pages. It never diagnoses." : "Explanations come from our sourced pages. AI explanations switch on when the AI service is connected.", signedIn ? (patient ? "Your result is saved to your account, and your assigned doctor can see it." : "Results are saved only for patient accounts.") : "Nothing is saved unless you are signed in."].map((t) => <li key={t} className="flex gap-3"><CheckCircle weight="fill" className="mt-1 size-5 shrink-0 text-brand" aria-hidden />{t}</li>)}</ul>
          <div className="flex gap-4 rounded-box bg-alert-tint p-5"><FirstAid weight="fill" className="mt-0.5 size-6 shrink-0 text-alert" aria-hidden /><p><strong className="text-alert">In an emergency, do not use this.</strong> Call 112 in Ghana or go to the nearest emergency department.</p></div>
          <label className="flex cursor-pointer gap-3 text-lg"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-5 shrink-0 accent-brand" />I understand this check gives general guidance, not a diagnosis, and does not replace a health worker.</label>
        </>}

        {step === 1 && <>
          <p className="text-lg">Do you have any of these right now? Tick all that apply.</p>
          <div className="grid gap-2">{EMERGENCIES.map((e) => <Choice key={e.id} type="checkbox" name="emergency" value={e.id} checked={a.emergencies.includes(e.id)} onChange={() => toggle("emergencies", e.id)}>{e.label}</Choice>)}</div>
          {emergency && <div role="alert" className="rounded-box bg-alert p-6 text-white"><Siren weight="fill" className="size-8" aria-hidden /><h3 className="mt-3 text-2xl">Get emergency help now</h3><p className="mt-2 text-lg">Call <a href="tel:112" className="font-semibold underline underline-offset-4">112</a> or go to the nearest emergency department. Do not wait to finish this check.</p><a href="tel:112" className="btn mt-5 bg-white text-alert hover:bg-alert-tint">Call 112</a></div>}
        </>}

        {step === 2 && <>
          {known?.age ? <p className="rounded-ctl bg-mist px-4 py-3">Filled in from your profile. Change anything that is wrong.</p> : null}
          <div className="max-w-xs"><label htmlFor="age" className="mb-1.5 block font-semibold">Your age in years</label><input id="age" type="number" inputMode="numeric" min={16} max={110} value={a.age || ""} onChange={(e) => set({ age: Number(e.target.value) })} className="input" /></div>
          <fieldset><legend className="mb-2 font-semibold">Sex recorded at birth</legend><p className="mb-3 text-[15px] text-soft">Some cancers affect only certain organs, so this changes the questions.</p><div className="grid gap-2 sm:grid-cols-2">{([["female", "Female"], ["male", "Male"], ["intersex", "Intersex"], ["not_said", "Prefer not to say"]] as [Sex, string][]).map(([v, t]) => <Choice key={v} name="sex" value={v} checked={a.sex === v} onChange={() => set({ sex: v, menopause: v === "female" ? a.menopause : undefined })}>{t}</Choice>)}</div></fieldset>
          {a.sex === "female" && a.age >= 35 && <fieldset><legend className="mb-2 font-semibold">Have your periods stopped for a year or more (menopause)?</legend><div className="grid gap-2 sm:grid-cols-2"><Choice name="meno" value="yes" checked={a.menopause === true} onChange={() => set({ menopause: true })}>Yes</Choice><Choice name="meno" value="no" checked={a.menopause === false} onChange={() => set({ menopause: false })}>No, or not sure</Choice></div></fieldset>}
        </>}

        {step === 3 && <>
          <p className="text-lg">Tick anything you have noticed. If you have none, continue.</p>
          {AREAS.map((area) => { const list = visible.filter((s) => s.area === area); if (!list.length) return null; const n = list.filter((s) => hasSym(s.id)).length;
            return <details key={area} open={area === AREAS[0] || n > 0} className="rounded-box border-[1.5px] border-line"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-semibold [&::-webkit-details-marker]:hidden">{area}{n > 0 && <span className="tag bg-brand text-white">{n} ticked</span>}</summary><div className="grid gap-2 px-4 pb-4">{list.map((s) => <Choice key={s.id} type="checkbox" name="symptom" value={s.id} checked={hasSym(s.id)} onChange={() => flipSym(s.id)}>{s.label}</Choice>)}</div></details>; })}
        </>}

        {step === 4 && a.symptoms.map((s) => { const sym = SYMPTOMS.find((x) => x.id === s.id)!; return (
          <fieldset key={s.id} className="rounded-box border-[1.5px] border-line p-5"><legend className="px-1 font-semibold">{sym.label}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">{DURATIONS.map(([v, t]) => <Choice key={v} name={`d-${s.id}`} value={v} checked={s.duration === v} onChange={() => setSym(s.id, { duration: v })}>{t}</Choice>)}</div>
            <label className="mt-4 flex cursor-pointer items-center gap-3"><input type="checkbox" checked={s.worse} onChange={(e) => setSym(s.id, { worse: e.target.checked })} className="size-5 accent-brand" />It is getting worse or bigger</label>
          </fieldset>); })}

        {step === 5 && <>
          <fieldset><legend className="mb-2 font-semibold">Tobacco</legend><div className="grid gap-2 sm:grid-cols-3">{RISKS.smoking.map(([v, t]) => <Choice key={v} name="smoking" value={v} checked={a.smoking === v} onChange={() => set({ smoking: v })}>{t}</Choice>)}</div></fieldset>
          <fieldset><legend className="mb-2 font-semibold">Alcohol</legend><div className="grid gap-2 sm:grid-cols-3">{RISKS.alcohol.map(([v, t]) => <Choice key={v} name="alcohol" value={v} checked={a.alcohol === v} onChange={() => set({ alcohol: v })}>{t}</Choice>)}</div></fieldset>
          <fieldset><legend className="mb-2 font-semibold">Has a parent, brother, sister or child had any of these?</legend><div className="grid gap-2 sm:grid-cols-2">{RISKS.family.map(([v, t]) => <Choice key={v} type="checkbox" name="family" value={v} checked={a.family.includes(v)} onChange={() => toggle("family", v)}>{t}</Choice>)}</div></fieldset>
          <fieldset><legend className="mb-2 font-semibold">Do any of these apply to you?</legend><div className="grid gap-2 sm:grid-cols-2">{RISKS.conditions.map(([v, t]) => <Choice key={v} type="checkbox" name="conditions" value={v} checked={a.conditions.includes(v)} onChange={() => toggle("conditions", v)}>{t}</Choice>)}</div></fieldset>
        </>}

        {step === 6 && <>
          <label htmlFor="story" className="block text-lg">Anything else you want to add, in your own words? This is optional.</label>
          <p className="text-[15px] text-soft">Please do not include names, phone numbers or other details that identify you.</p>
          <textarea id="story" rows={5} maxLength={1000} value={a.story} onChange={(e) => set({ story: e.target.value })} className="input py-3" />
          <div className="rounded-box bg-mist p-5"><h3 className="text-lg">Your answers</h3><p className="mt-2">{a.age} years old · {a.symptoms.length ? `${a.symptoms.length} symptom${a.symptoms.length > 1 ? "s" : ""}` : "no symptoms"} · {a.emergencies.length ? `${a.emergencies.length} emergency sign${a.emergencies.length > 1 ? "s" : ""}` : "no emergency signs"}</p></div>
        </>}
      </div>

      {err && <p role="alert" className="mt-6 rounded-ctl bg-alert-tint px-4 py-3 font-semibold text-alert">{err}</p>}
      <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
        {step > 0 ? <button type="button" onClick={back} className="btn btn-line"><ArrowLeft className="size-5" aria-hidden />Back</button> : <span />}
        {step < STEPS.length - 1 ? <button type="button" onClick={next} className="btn btn-main">{emergency ? "Continue anyway" : step === 3 && !a.symptoms.length ? "I have no symptoms" : "Continue"}<ArrowRight className="size-5" aria-hidden /></button>
          : <button type="button" onClick={submit} disabled={busy} className="btn btn-main">{busy ? "Preparing your result" : "See my result"}</button>}
      </div>
    </div>
  );
}

function ResultView({ r, sources, signedIn, patient, restart, head }: { r: Result; sources: Src; signedIn: boolean; patient: boolean; restart: () => void; head: React.RefObject<HTMLHeadingElement | null> }) {
  const u = URGENCY[r.urgency], t = r.text, refs = t.cite.map((k) => ({ k, ...sources[k] })).filter((x) => x.url);
  const box = "rounded-box bg-paper p-6 ring-1 ring-line sm:p-8";
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className={`rounded-box p-6 sm:p-8 ${TONE[r.urgency]}`} aria-labelledby="urgency">
        <p className="text-[15px] font-semibold opacity-80">Our advice</p>
        <h2 id="urgency" ref={head} tabIndex={-1} className="mt-1 flex items-center gap-3 text-[clamp(1.8rem,1.3rem+2vw,2.6rem)] outline-none">{r.urgency === "EMERGENCY" ? <Siren weight="fill" className="size-9 shrink-0" aria-hidden /> : r.urgency === "ROUTINE" ? <CheckCircle weight="fill" className="size-9 shrink-0 text-brand" aria-hidden /> : <Stethoscope weight="duotone" className="size-9 shrink-0" aria-hidden />}{u.label}</h2>
        <p className="mt-3 max-w-[60ch] text-lg">{u.when}</p>
        {r.urgency === "EMERGENCY" && <a href="tel:112" className="btn mt-5 bg-white text-alert">Call 112</a>}
      </section>

      <div className={`rounded-box border-[1.5px] border-dashed p-6 sm:p-8 ${r.mode === "ai" ? "border-brand/50" : "border-line"} bg-paper`}>
        <span className="tag bg-mist text-brand"><Robot weight="duotone" className="size-4" aria-hidden />{r.mode === "ai" ? "Written by AI, checked against fixed safety rules" : "Written from our sourced pages by fixed rules"}</span>
        <p className="mt-4 text-xl">{t.summary}</p>
        <p className="mt-4 text-[15px] text-soft">This is not a diagnosis. Only a health worker's examination and tests can find out what is causing your symptoms.</p>
      </div>
      <Confidence e={r.engine} />

      {t.warningSigns.length > 0 && <section className={box}><h3 className="flex items-center gap-2 text-xl"><Warning weight="duotone" className="size-6 text-brand" aria-hidden />What needs checking</h3><ul className="mt-4 divide-y divide-line">{t.warningSigns.map((w) => <li key={w.sign} className="py-3"><strong>{w.sign}</strong><p className="text-soft">{w.explanation}</p></li>)}</ul></section>}

      {t.possibleCauses.length > 0 && <section className={box}><h3 className="text-xl">What can cause this</h3><div className="mt-4 grid gap-6 md:grid-cols-2">
        <div><h4 className="font-semibold">Common causes</h4><ul className="mt-2 space-y-3">{t.possibleCauses.filter((c) => c.kind === "common").map((c) => <li key={c.name}><span className="font-semibold">{c.name}</span><p className="text-[15px] text-soft">{c.explanation}</p></li>)}</ul></div>
        <div><h4 className="font-semibold">Less often, and worth ruling out</h4><ul className="mt-2 space-y-3">{t.possibleCauses.filter((c) => c.kind !== "common").map((c) => <li key={c.name}><span className="font-semibold">{c.name}</span><p className="text-[15px] text-soft">{c.explanation}</p></li>)}</ul>
          {r.engine.investigate.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{r.engine.investigate.map((i) => <li key={i.slug}><Link href={`/knowledge/${i.slug}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-mist px-3.5 text-[15px] font-semibold hover:bg-line">Read about {i.name.toLowerCase()}<ArrowRight className="size-4" aria-hidden /></Link></li>)}</ul>}</div>
      </div></section>}

      <div className="grid gap-6 md:grid-cols-2">
        <section className={box}><h3 className="text-xl">What to do next</h3><ol className="mt-4 list-decimal space-y-2 pl-5">{t.nextSteps.map((s) => <li key={s}>{s}</li>)}</ol>
          {r.engine.tests.length > 0 && <><h4 className="mt-6 font-semibold">Tests a doctor may consider</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-soft">{r.engine.tests.map((s) => <li key={s}>{s}</li>)}</ul></>}
          {r.engine.specialists.length > 0 && <><h4 className="mt-6 font-semibold">Specialists who deal with this</h4><p className="mt-1 text-soft">{r.engine.specialists.join(", ")}</p></>}
          <div className="mt-6 flex flex-wrap gap-3"><Link href={r.engine.investigate[0] ? `/specialists?cancer=${r.engine.investigate[0].slug}` : "/specialists"} className="btn btn-main btn-sm">Book a specialist</Link><Link href="/hospitals" className="btn btn-line btn-sm">Find a hospital near me</Link></div></section>
        <section className={box}><h3 className="text-xl">Questions to ask your doctor</h3><ul className="mt-4 space-y-2">{t.questions.map((q) => <li key={q} className="flex gap-3"><span aria-hidden className="mt-[.6em] size-2 shrink-0 rounded-full bg-brand" />{q}</li>)}</ul>
          {t.riskFactors.length > 0 && <><h4 className="mt-6 font-semibold">Your risk factors</h4><ul className="mt-2 space-y-2">{t.riskFactors.map((f) => <li key={f.factor}><span className="font-semibold">{f.factor}.</span> <span className="text-soft">{f.explanation}</span></li>)}</ul><p className="mt-2 text-[14px] text-soft">A risk factor makes something more likely. It does not mean you have it.</p></>}</section>
      </div>

      <section className="rounded-box bg-alert-tint p-6 sm:p-8"><h3 className="flex items-center gap-2 text-xl text-alert"><FirstAid weight="fill" className="size-6" aria-hidden />Get emergency help if you notice</h3><ul className="mt-3 grid gap-x-8 gap-y-1 md:grid-cols-2">{t.urgentSigns.map((s) => <li key={s}>{s}</li>)}</ul><p className="mt-3 font-semibold">Call 112 in Ghana.</p></section>

      {refs.length > 0 && <section className={box}><h3 className="text-lg">Sources</h3><ol className="mt-3 space-y-2 text-[15px]">{refs.map((s, i) => <li key={s.k} className="flex gap-3"><span className="w-5 shrink-0 font-semibold">{i + 1}</span><span>{s.organisation}. <a href={s.url} target="_blank" rel="noopener noreferrer" className="link font-normal">{s.title}<ArrowSquareOut className="ml-1 inline size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a></span></li>)}</ol></section>}

      <div className="flex flex-col gap-4 rounded-box bg-mist p-6 sm:flex-row sm:items-center sm:justify-between">
        <p>{r.saved ? <>Saved to your account. Your assigned doctor can review it. <Link href={`/account/assessments/${r.id}`} className="link">Open it</Link></> : signedIn ? (patient ? "This result could not be saved on the test version." : "Results are saved only for patient accounts.") : <>Not saved. <Link href="/register" className="link">Create an account</Link> or <Link href="/sign-in" className="link">sign in</Link> to keep your results and share them with a doctor.</>}</p>
        <div className="flex shrink-0 gap-3"><button type="button" onClick={() => print()} className="btn btn-line btn-sm"><Printer className="size-5" aria-hidden />Print</button><button type="button" onClick={restart} className="btn btn-line btn-sm">Start again</button></div>
      </div>
    </div>
  );
}
