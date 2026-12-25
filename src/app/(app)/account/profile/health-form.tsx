import { CheckCircle, LockSimple } from "@phosphor-icons/react/dist/ssr";
import { box } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { dayTime } from "@/components/ui";
import { saveHealth, withdrawHealthConsent } from "@/app/care-actions";
import { HEALTH_FIELDS, LIFESTYLE, type Health } from "@/content/records";

/** The patient's health profile. Every answer is optional and encrypted. */
export function HealthForm({ health, agreed, updated, withdrawn }: { health: Partial<Health> | null; agreed: boolean; updated: Date | null; withdrawn: boolean }) {
  const v = (k: keyof Health) => (health?.[k] as string | undefined) ?? "";
  const filled = HEALTH_FIELDS.filter(([k]) => v(k)).length;
  return (
    <section id="health" className={box} aria-labelledby="health-h">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="health-h" className="text-xl">Health profile</h2><p className="mt-2 max-w-[62ch] text-soft">Helps your doctors assess you accurately before and during appointments. Every answer is optional. Write in your own words.</p></div>
        <p className="flex items-center gap-2 text-[15px] font-semibold"><span aria-hidden className="flex gap-0.5">{HEALTH_FIELDS.map(([k]) => <span key={k} className={`h-2 w-3 rounded-full ${v(k) ? "bg-brand" : "bg-line"}`} />)}</span>{filled} of {HEALTH_FIELDS.length} sections filled</p></div>
      <p className="mt-4 flex gap-3 rounded-ctl bg-mist p-4 text-[15px]"><LockSimple weight="fill" className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden /><span>Encrypted, and seen only by you and the clinicians you share your record with. Administrators cannot read it. Each time you save, your care team is told that something changed.{updated ? ` Last updated ${dayTime(updated)}.` : ""}</span></p>
      {withdrawn && <p role="status" className="mt-4 flex items-center gap-2 rounded-ctl bg-sky p-4 font-semibold"><CheckCircle weight="fill" className="size-5" aria-hidden />Consent withdrawn. Your health profile has been deleted.</p>}
      <Form action={saveHealth} className="mt-6 space-y-6">
        <div className="grid gap-5 md:grid-cols-2">{HEALTH_FIELDS.map(([k, label, hint]) => <Field key={k} label={label} name={k} rows={3} hint={hint} defaultValue={v(k)} maxLength={1500} />)}</div>
        <fieldset><legend className="mb-3 font-semibold">Lifestyle</legend><div className="grid gap-5 sm:grid-cols-3">
          <Field label="Tobacco" name="smoking" options={LIFESTYLE.smoking.map(([a, b]) => [a, b] as [string, string])} defaultValue={v("smoking")} />
          <Field label="Alcohol" name="alcohol" options={LIFESTYLE.alcohol.map(([a, b]) => [a, b] as [string, string])} defaultValue={v("alcohol")} />
          <Field label="Physical activity" name="activity" options={LIFESTYLE.activity.map(([a, b]) => [a, b] as [string, string])} defaultValue={v("activity")} />
          <Field label="Height (cm)" name="heightCm" inputMode="numeric" defaultValue={v("heightCm")} />
          <Field label="Weight (kg)" name="weightKg" inputMode="decimal" defaultValue={v("weightKg")} />
        </div></fieldset>
        {!agreed && <label className="flex cursor-pointer items-start gap-3 rounded-ctl border-[1.5px] border-deep p-4"><input type="checkbox" name="consent" className="mt-1 size-5 accent-brand" /><span><strong>I agree to Anidaso storing this health information</strong><span className="block text-[15px] text-soft">It is used only for my care, shared only with clinicians I choose, and I can withdraw my consent and delete it at any time.</span></span></label>}
        <Submit>Save health profile</Submit>
      </Form>
      {agreed && <details className="mt-6"><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Withdraw consent and delete my health profile</summary>
        <form action={withdrawHealthConsent} className="mt-3 space-y-3 rounded-ctl bg-alert-tint p-4"><label className="flex items-start gap-3"><input type="checkbox" name="confirm" required className="mt-1 size-5 accent-alert" /><span>I understand my health profile will be deleted. Symptom checks, documents and appointments are kept.</span></label><button className="btn btn-line btn-sm">Withdraw and delete</button></form></details>}
    </section>
  );
}
