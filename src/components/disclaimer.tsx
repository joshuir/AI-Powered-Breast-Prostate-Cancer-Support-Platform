import { Info } from "@phosphor-icons/react/dist/ssr";
import type { Engine } from "@/server/assess/engine";

/** The required AI disclaimer. Exact wording agreed with the owner; do not shorten. */
export const AI_DISCLAIMER = "AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice.";
export function AiDisclaimer({ className = "" }: { className?: string }) {
  return <p role="note" className={`flex gap-3 rounded-box border-[1.5px] border-deep bg-paper p-4 text-[15px] font-semibold ${className}`}><Info weight="fill" className="mt-0.5 size-5 shrink-0" aria-hidden />{AI_DISCLAIMER}</p>;
}

const LEVELS = ["none", "limited", "moderate", "strong"] as const;
/** Guideline match with plain limits. Older saved checks have no confidence; nothing is shown for them. */
export function Confidence({ e }: { e: Pick<Engine, "confidence" | "limitations"> }) {
  if (!e.confidence) return null;
  const n = LEVELS.indexOf(e.confidence.level);
  return (
    <section aria-labelledby="conf" className="rounded-box bg-paper p-6 ring-1 ring-line sm:p-8">
      <h3 id="conf" className="text-xl">How sure is this?</h3>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span aria-hidden className="flex gap-1">{[1, 2, 3].map((i) => <span key={i} className={`h-2.5 w-9 rounded-full ${i <= n ? "bg-deep" : "bg-line"}`} />)}</span>
        <strong>{e.confidence.label}</strong>
      </div>
      <p className="mt-2 max-w-[65ch] text-soft">{e.confidence.meaning} This measures how closely your answers match the rules, not your chance of having cancer.</p>
      <h4 className="mt-6 font-semibold">What this check cannot do</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-soft">{e.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
      <p className="mt-5 rounded-ctl bg-mist p-4"><strong>A doctor must confirm any result.</strong> Take this summary to a health worker, or book a specialist below.</p>
    </section>
  );
}
