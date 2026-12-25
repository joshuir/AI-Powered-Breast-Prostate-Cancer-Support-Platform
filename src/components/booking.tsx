"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MapPin, VideoCamera } from "@phosphor-icons/react";
import { Field, Form, Submit } from "./form";
import { bookAppointment } from "@/app/care-actions";
import type { Slot } from "@/server/booking";

const tz = "Africa/Accra";
const dayKey = (iso: string) => iso.slice(0, 10); // Accra is UTC all year
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: tz });
const dayLabel = fmt({ weekday: "short", day: "numeric", month: "short" }), timeLabel = fmt({ hour: "2-digit", minute: "2-digit" }), longLabel = fmt({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Pick a day, a time and a type, then confirm. The server checks the slot again before booking. */
export function BookingPicker({ practitionerId, name, slots, replaces, canBook, signInHref }: { practitionerId: string; name: string; slots: Slot[]; replaces?: string; canBook: boolean; signInHref: string }) {
  const days = useMemo(() => [...new Set(slots.map((s) => dayKey(s.start)))], [slots]);
  const [day, setDay] = useState(days[0]), [start, setStart] = useState<string>(), [mode, setMode] = useState<"VIRTUAL" | "IN_PERSON">();
  const today = slots.filter((s) => dayKey(s.start) === day), slot = slots.find((s) => s.start === start);
  if (!slots.length) return <p className="rounded-box bg-mist p-5">No open times in the next four weeks. Please check again later, or choose another specialist.</p>;
  const pickTime = (s: Slot) => { setStart(s.start); setMode(s.modes.length === 1 ? s.modes[0] : mode && s.modes.includes(mode) ? mode : undefined); };
  return (
    <div className="space-y-6">
      <fieldset className="min-w-0"><legend className="mb-3 font-semibold">1. Choose a day</legend>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">{days.map((d) => { const [w, n, m] = dayLabel.format(new Date(d + "T12:00:00Z")).split(" "); return <button type="button" key={d} onClick={() => { setDay(d); setStart(undefined); }} aria-pressed={d === day} className={`grid min-w-[74px] shrink-0 place-items-center rounded-ctl border-[1.5px] px-3 py-2.5 leading-tight ${d === day ? "border-deep bg-deep text-white" : "border-line bg-paper hover:border-deep"}`}><span className="text-[13px] uppercase tracking-wide opacity-80">{w}</span><strong className="text-xl">{n}</strong><span className="text-[13px]">{m}</span></button>; })}</div></fieldset>
      <fieldset><legend className="mb-3 font-semibold">2. Choose a time <span className="font-normal text-soft">(Accra time)</span></legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{today.map((s) => <button type="button" key={s.start} onClick={() => pickTime(s)} aria-pressed={s.start === start} className={`min-h-11 rounded-ctl border-[1.5px] font-semibold tabular-nums ${s.start === start ? "border-brand bg-brand text-white" : "border-line bg-paper hover:border-brand"}`}>{timeLabel.format(new Date(s.start))}</button>)}</div></fieldset>
      {slot && <fieldset><legend className="mb-3 font-semibold">3. Online or in person?</legend>
        <div className="grid gap-3 sm:grid-cols-2">{slot.modes.map((m) => <label key={m} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-ctl border-[1.5px] px-4 ${mode === m ? "border-brand bg-mist" : "border-line bg-paper"}`}><input type="radio" name="mode-pick" checked={mode === m} onChange={() => setMode(m)} className="size-5 accent-brand" />{m === "VIRTUAL" ? <VideoCamera weight="duotone" className="size-6 text-brand" aria-hidden /> : <MapPin weight="duotone" className="size-6 text-brand" aria-hidden />}<span><strong className="block">{m === "VIRTUAL" ? "Online video call" : "In person"}</strong><span className="text-[14px] text-soft">{m === "VIRTUAL" ? "The doctor sends a link before the call" : "At the doctor's clinic"}</span></span></label>)}</div></fieldset>}
      {slot && mode && (canBook ? (
        <Form action={bookAppointment} className="space-y-5 rounded-box border-[1.5px] border-deep bg-paper p-5 sm:p-6">
          <input type="hidden" name="practitionerId" value={practitionerId} /><input type="hidden" name="start" value={slot.start} /><input type="hidden" name="mode" value={mode} /><input type="hidden" name="replaces" value={replaces ?? ""} />
          <p className="text-lg"><strong>{longLabel.format(new Date(slot.start))}</strong> with {name}, {mode === "VIRTUAL" ? "online" : "in person"}.</p>
          <Field label="What would you like to discuss? (optional)" name="reason" rows={3} maxLength={500} hint="Only you and this doctor can read this. It is encrypted." />
          <label className="flex cursor-pointer items-start gap-3 rounded-ctl bg-mist p-4"><input type="checkbox" name="share" defaultChecked className="mt-1 size-5 accent-brand" /><span><strong>Share my record with {name}</strong><span className="block text-[15px] text-soft">Lets them see your symptom checks, documents and profile before and after the appointment. You can stop sharing at any time from your account.</span></span></label>
          <Submit>{replaces ? "Move my appointment" : "Confirm booking"}</Submit>
        </Form>
      ) : <div className="rounded-box bg-mist p-5"><p className="font-semibold">Sign in with a patient account to book this time.</p><div className="mt-4 flex flex-wrap gap-3"><Link href={signInHref} className="btn btn-main">Sign in</Link><Link href="/register" className="btn btn-line">Create an account</Link></div></div>)}
    </div>
  );
}
