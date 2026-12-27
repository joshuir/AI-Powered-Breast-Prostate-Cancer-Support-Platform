"use client";
import { ArrowSquareOut, CheckCircle, MinusCircle, Question, Warning } from "@phosphor-icons/react";
import type { Signal, Study } from "@/server/evidence";

/** Shape and words carry the meaning, not colour alone. */
export const SIGNAL: Record<Signal, [string, typeof Question, string]> = { effect: ["Found an effect or a link", CheckCircle, "bg-sky text-ink"], none: ["Found no clear effect", MinusCircle, "bg-mist text-ink ring-1 ring-soft/40"], unsure: ["Not certain yet", Question, "bg-paper text-ink ring-1 ring-dashed ring-soft"] };
export const SignalTag = ({ s }: { s: Signal }) => { const [t, I, c] = SIGNAL[s]; return <span className={`tag ${c}`}><I weight="fill" className="size-4" aria-hidden />{t}</span>; };
export function StudyItem({ s, pro, n }: { s: Study; pro?: boolean; n?: number }) {
  return (
    <li className="border-t border-line py-5 first:border-t-0" id={n ? `study-${s.id}` : undefined}>
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="link text-[17px] font-semibold leading-snug">{s.title}<ArrowSquareOut className="ml-1 inline size-4" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>
      <p className="mt-1 text-[15px] text-soft">{[s.authors, s.journal, s.year].filter(Boolean).join(". ")}</p>
      {s.says && <blockquote className="mt-2.5 border-l-[3px] border-brand pl-4"><span className="text-[13px] font-semibold text-soft">The authors conclude</span><p>{s.says}</p></blockquote>}
      {s.concern && <p className="mt-2 flex gap-2 text-[15px] font-semibold text-alert"><Warning weight="fill" className="mt-1 size-4 shrink-0" aria-hidden />The journal has raised a concern about this paper. Do not rely on it.</p>}
      <p className="mt-2.5 flex flex-wrap gap-1.5"><span className="tag bg-deep text-white">{s.design}</span>{s.signal && <SignalTag s={s.signal} />}{s.africa && <span className="tag bg-mist text-ink">Includes Africa</span>}{s.open && <span className="tag bg-mist text-ink">Free to read</span>}{pro && s.cited > 0 && <span className="tag bg-mist text-soft">Cited {s.cited === 1 ? "once" : `${s.cited} times`}</span>}{pro && <span className="tag bg-mist text-soft">PMID {s.id}</span>}</p>
    </li>
  );
}
