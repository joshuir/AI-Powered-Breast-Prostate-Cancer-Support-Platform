import Link from "next/link";
import { Robot } from "@phosphor-icons/react/dist/ssr";
import { DURATIONS, EMERGENCIES, RISKS, SYMPTOMS, URGENCY, type Answers, type Urgency } from "@/content/assessment";
import type { Engine } from "@/server/assess/engine";
import type { Explanation } from "@/server/assess/explain";
import { PrintButton } from "./print";
import { box, UrgencyTag } from "./care";
import { AiDisclaimer, Confidence } from "./disclaimer";
import { dayTime, DoctorBox, DoctorTag } from "./ui";

const label = (xs: readonly (readonly [string, string])[], v: string) => xs.find((x) => x[0] === v)?.[1] ?? v;

/** A saved symptom check, for the patient or an assigned clinician. Clinicians see the answers in full. */
export function AssessmentDetail({ at, urgency, mode, data, review, reviewer, reviewedAt, clinician, children }: { at: Date; urgency: Urgency; mode: string; data: { answers: Answers; engine: Engine; text: Explanation }; review: string; reviewer: string | null | undefined; reviewedAt: Date | null; clinician?: boolean; children?: React.ReactNode }) {
  const { answers: a, engine: e, text: t } = data;
  return (
    <div className="space-y-6">
      <div><p className="text-soft">{dayTime(at)}</p><h1 className="mt-1">Symptom check</h1><div className="mt-3 flex flex-wrap gap-2"><UrgencyTag u={urgency} /><span className="tag bg-mist text-soft">{mode === "ai" ? "AI explanation" : "Fixed explanation"}</span></div><div className="mt-4 print:hidden"><PrintButton>Print or save as PDF</PrintButton></div></div>
      {review ? <DoctorBox><DoctorTag>Reviewed by {reviewer}{reviewedAt ? `, ${dayTime(reviewedAt)}` : ""}</DoctorTag><p className="mt-3 whitespace-pre-line text-lg">{review}</p></DoctorBox> : <p className="rounded-box bg-paper p-5 text-soft">{clinician ? "Not reviewed yet." : "A doctor has not reviewed this yet. If your symptoms get worse, do not wait: see a health worker."}</p>}
      <AiDisclaimer />
      {children}
      <section className={box}><h2 className="text-xl">Advice from the safety rules</h2><p className="mt-2 text-lg font-semibold">{URGENCY[urgency].label}</p><p className="mt-1">{URGENCY[urgency].when}</p>
        {e.flags.length > 0 && <ul className="mt-4 divide-y divide-line">{e.flags.map((f) => <li key={f.id} className="py-3"><strong>{f.title}</strong> <span className="tag ml-1 bg-mist text-soft">{URGENCY[f.urgency].label}</span><p className="text-soft">{f.why}</p></li>)}</ul>}</section>
      <section className="rounded-box border-[1.5px] border-dashed border-brand/50 bg-paper p-6 sm:p-8"><span className="tag bg-mist text-brand"><Robot weight="duotone" className="size-4" aria-hidden />{mode === "ai" ? "Written by AI" : "Written by fixed rules"}</span><p className="mt-4 text-lg">{t.summary}</p>
        {t.toInvestigate.length > 0 && <><h3 className="mt-6 font-semibold">May need checking</h3><ul className="mt-2 space-y-1">{t.toInvestigate.map((x) => <li key={x.condition}><strong>{x.condition}.</strong> <span className="text-soft">{x.why}</span></li>)}</ul></>}
        <h3 className="mt-6 font-semibold">Next steps</h3><ol className="mt-2 list-decimal space-y-1 pl-5">{t.nextSteps.map((s) => <li key={s}>{s}</li>)}</ol>
        {e.investigate.length > 0 && <p className="mt-4 text-[15px]">Read more: {e.investigate.map((i, n) => <span key={i.slug}>{n > 0 && ", "}<Link className="link" href={`/knowledge/${i.slug}`}>{i.name}</Link></span>)}</p>}</section>
      <Confidence e={e} />
      <section className={box}><h2 className="text-xl">{clinician ? "What the patient reported" : "Your answers"}</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3"><div><dt className="text-[15px] text-soft">Age</dt><dd className="font-semibold">{a.age}</dd></div><div><dt className="text-[15px] text-soft">Sex at birth</dt><dd className="font-semibold">{{ female: "Female", male: "Male", intersex: "Intersex", not_said: "Not said" }[a.sex]}{a.menopause ? ", after menopause" : ""}</dd></div><div><dt className="text-[15px] text-soft">Tobacco and alcohol</dt><dd className="font-semibold">{label(RISKS.smoking, a.smoking)}; {label(RISKS.alcohol, a.alcohol).toLowerCase()}</dd></div></dl>
        <h3 className="mt-6 font-semibold">Symptoms</h3>{a.symptoms.length ? <table className="data mt-2"><thead><tr><th scope="col">Symptom</th><th scope="col">How long</th><th scope="col">Getting worse</th></tr></thead><tbody>{a.symptoms.map((s) => <tr key={s.id}><td>{SYMPTOMS.find((x) => x.id === s.id)?.label}</td><td>{label(DURATIONS, s.duration)}</td><td>{s.worse ? "Yes" : "No"}</td></tr>)}</tbody></table> : <p className="mt-2 text-soft">None reported.</p>}
        <h3 className="mt-6 font-semibold">Emergency signs</h3><p className="mt-1">{a.emergencies.length ? a.emergencies.map((x) => EMERGENCIES.find((y) => y.id === x)?.label).join("; ") : "None"}</p>
        <h3 className="mt-6 font-semibold">Family history and conditions</h3><p className="mt-1">{[...a.family.map((f) => label(RISKS.family, f) + " in the family"), ...a.conditions.map((c) => label(RISKS.conditions, c))].join("; ") || "None reported"}</p>
        {a.story && <><h3 className="mt-6 font-semibold">In their own words</h3><p className="mt-1 whitespace-pre-line">{a.story}</p></>}
      </section>
    </div>
  );
}
