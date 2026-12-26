"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Lightning, MapPin, VideoCamera } from "@phosphor-icons/react";
import { Field, Form, Submit } from "./form";
import { bookAppointment } from "@/app/care-actions";
import type { Slot } from "@/server/booking";

type Mode = "VIRTUAL" | "IN_PERSON";
const tz = "Africa/Accra";
const dayKey = (iso: string) => iso.slice(0, 10); // Accra is UTC all year
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: tz });
const dayLabel = fmt({ weekday: "short", day: "numeric", month: "short" }), timeLabel = fmt({ hour: "2-digit", minute: "2-digit" }), longLabel = fmt({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const MODES: [Mode, string, string, typeof VideoCamera][] = [["VIRTUAL", "Online video call", "From home. The doctor sends a link before the call.", VideoCamera], ["IN_PERSON", "In person", "At the doctor's clinic.", MapPin]];
const part = (d: Date) => { const h = Number(fmt({ hour: "2-digit", hour12: false }).format(d)); return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening"; };

/** Three short steps: how, when, confirm. The server checks the slot again before booking. */
export function BookingPicker({ practitionerId, name, slots, replaces, canBook, signInHref }: { practitionerId: string; name: string; slots: Slot[]; replaces?: string; canBook: boolean; signInHref: string }) {
  const offered = MODES.filter(([m]) => slots.some((s) => s.modes.includes(m)));
  const [mode, setMode] = useState<Mode | undefined>(offered.length === 1 ? offered[0][0] : undefined);
  const mine = useMemo(() => (mode ? slots.filter((s) => s.modes.includes(mode)) : []), [slots, mode]);
  const days = useMemo(() => [...new Set(mine.map((s) => dayKey(s.start)))], [mine]);
  const [day, setDay] = useState<string>(), [start, setStart] = useState<string>();
  const today = day ?? days[0], slot = mine.find((s) => s.start === start);
  if (!slots.length) return <p className="rounded-box bg-mist p-5">No open times in the next four weeks. Please check again later, or choose another specialist.</p>;
  const step = !mode ? 1 : !slot ? 2 : 3;
  const groups = ["Morning", "Afternoon", "Evening"].map((g) => [g, mine.filter((s) => dayKey(s.start) === today && part(new Date(s.start)) === g)] as const).filter(([, l]) => l.length);
  const first = mine[0];

  return (
    <div className="space-y-6">
      <ol aria-label="Booking steps" className="grid grid-cols-3 gap-2 text-[14px] font-semibold">{["How", "When", "Confirm"].map((t, i) => <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={`flex items-center gap-2 border-t-[3px] pt-2 ${step > i ? "border-deep" : step === i + 1 ? "border-brand" : "border-line text-soft"}`}>{step > i + 1 ? <Check weight="bold" className="size-4" aria-hidden /> : null}{t}</li>)}</ol>

      <fieldset><legend className="mb-3 text-lg font-semibold">How would you like to meet?</legend>
        <div className="grid gap-3 sm:grid-cols-2">{offered.map(([m, t, d, I]) => <label key={m} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-ctl border-[1.5px] px-4 py-3 ${mode === m ? "border-brand bg-mist" : "border-line bg-paper hover:border-deep"}`}><input type="radio" name="mode-pick" checked={mode === m} onChange={() => { setMode(m); setStart(undefined); setDay(undefined); }} className="size-5 accent-brand" /><I weight="duotone" className="size-7 shrink-0 text-brand" aria-hidden /><span><strong className="block">{t}</strong><span className="text-[14px] text-soft">{d}</span></span></label>)}</div></fieldset>

      {mode && <fieldset className="min-w-0"><legend className="mb-3 text-lg font-semibold">When? <span className="text-[15px] font-normal text-soft">Accra time</span></legend>
        {first && <button type="button" onClick={() => { setDay(dayKey(first.start)); setStart(first.start); }} className={`mb-4 flex min-h-12 w-full items-center gap-3 rounded-ctl border-[1.5px] px-4 text-left ${start === first.start ? "border-brand bg-brand text-white" : "border-deep bg-paper hover:bg-mist"}`}><Lightning weight="fill" className="size-5 shrink-0" aria-hidden /><span><strong>Next available:</strong> {longLabel.format(new Date(first.start))}</span></button>}
        <p className="mb-2 text-[15px] font-semibold">Or choose a day</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">{days.map((d) => { const [w, n, m] = dayLabel.format(new Date(d + "T12:00:00Z")).split(" "); return <button type="button" key={d} onClick={() => { setDay(d); setStart(undefined); }} aria-pressed={d === today} aria-label={dayLabel.format(new Date(d + "T12:00:00Z"))} className={`grid min-w-[70px] shrink-0 place-items-center rounded-ctl border-[1.5px] px-3 py-2 leading-tight ${d === today ? "border-deep bg-deep text-white" : "border-line bg-paper hover:border-deep"}`}><span className="text-[12px] uppercase tracking-wide opacity-80">{w}</span><strong className="text-xl">{n}</strong><span className="text-[12px]">{m}</span></button>; })}</div>
        <div className="mt-3 space-y-4">{groups.map(([g, l]) => <div key={g}><p className="mb-2 text-[14px] font-semibold text-soft">{g}</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{l.map((s) => <button type="button" key={s.start} onClick={() => setStart(s.start)} aria-pressed={s.start === start} className={`min-h-11 rounded-ctl border-[1.5px] font-semibold tabular-nums ${s.start === start ? "border-brand bg-brand text-white" : "border-line bg-paper hover:border-brand"}`}>{timeLabel.format(new Date(s.start))}</button>)}</div></div>)}</div>
      </fieldset>}

      {slot && mode && (canBook ? (
        <Form action={bookAppointment} className="space-y-5 rounded-box border-[1.5px] border-deep bg-paper p-5 sm:p-6">
          <input type="hidden" name="practitionerId" value={practitionerId} /><input type="hidden" name="start" value={slot.start} /><input type="hidden" name="mode" value={mode} /><input type="hidden" name="replaces" value={replaces ?? ""} />
          <p className="text-lg"><strong>{longLabel.format(new Date(slot.start))}</strong> with {name}, {mode === "VIRTUAL" ? "online" : "in person"}.</p>
          <Field label="What would you like to discuss? (optional)" name="reason" rows={2} maxLength={500} hint="Only you and this doctor can read this. It is encrypted." />
          <label className="flex cursor-pointer items-start gap-3 rounded-ctl bg-mist p-4"><input type="checkbox" name="share" defaultChecked className="mt-1 size-5 accent-brand" /><span><strong>Share my record with {name}</strong><span className="block text-[15px] text-soft">Lets them see your health profile, symptom checks, scans and documents. You can stop sharing at any time.</span></span></label>
          <Submit>{replaces ? "Move my appointment" : "Confirm booking"}</Submit>
          <p className="text-[14px] text-soft">You will get a confirmation now, and reminders before the appointment. You choose when on the Notifications page.</p>
        </Form>
      ) : <div className="rounded-box bg-mist p-5"><p className="font-semibold">Sign in with a patient account to book {longLabel.format(new Date(slot.start))}.</p><div className="mt-4 flex flex-wrap gap-3"><Link href={signInHref} className="btn btn-main">Sign in</Link><Link href="/register" className="btn btn-line">Create an account</Link></div></div>)}
    </div>
  );
}
