import Link from "next/link";
import { CaretLeft, CaretRight, MapPin, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { dataOpen } from "@/db";
import { box, Empty, StatusTag } from "@/components/care";
import { requireUser } from "@/server/auth/current";
import { openSlots } from "@/server/booking";
import { key, parseDay, range, shift, type View } from "@/server/calendar";
import { appointmentsFor } from "@/server/care";
export const metadata = { title: "Schedule" };

const f = (o: Intl.DateTimeFormatOptions) => (d: Date) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "Africa/Accra" }).format(d);
const time = f({ hour: "2-digit", minute: "2-digit" }), wd = f({ weekday: "short" }), full = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" }), short = f({ day: "numeric", month: "short" }), month = f({ month: "long", year: "numeric" });
type A = Awaited<ReturnType<typeof appointmentsFor>>[number];
const TONE: Record<string, string> = { CONFIRMED: "border-brand bg-[#e6efff]", COMPLETED: "border-soft bg-mist", MISSED: "border-alert bg-alert-tint" };
const toA = (a: A) => `/clinic/appointments?show=${a.status === "CONFIRMED" ? "upcoming" : a.status === "COMPLETED" ? "completed" : "cancelled"}#a-${a.id}`;

function Entry({ a, small }: { a: A; small?: boolean }) {
  const I = a.mode === "VIRTUAL" ? VideoCamera : MapPin;
  return (
    <Link href={toA(a)} className={`block min-h-11 rounded-lg border-l-4 px-3 py-2 leading-snug hover:ring-1 hover:ring-deep ${TONE[a.status]} ${small ? "text-[14px]" : ""}`}>
      <span className="flex items-center gap-1.5 font-semibold tabular-nums"><I className="size-4 shrink-0" aria-hidden />{time(a.startsAt)}<span className="sr-only">, {a.mode === "VIRTUAL" ? "online" : "in person"}{a.status !== "CONFIRMED" && `, ${a.status.toLowerCase()}`}</span></span>
      <span className="block break-words">{a.patient}</span>
    </Link>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const { user } = await requireUser("records.view_assigned"), sp = await searchParams;
  if (!dataOpen) return <div className="space-y-6"><h1>Schedule</h1><section className={box}>Needs the database, which is not connected on this test version yet.</section></div>;
  const view: View = sp.view === "day" || sp.view === "month" ? sp.view : "week", date = parseDay(sp.date), days = range(view, date), today = key(new Date());
  const [all, slots] = await Promise.all([appointmentsFor(user), view === "month" ? [] : openSlots(user.id)]);
  const mine = all.filter((a) => a.practitionerId === user.id && a.status !== "CANCELLED").sort((a, b) => +a.startsAt - +b.startsAt);
  const byDay = Map.groupBy(mine, (a) => key(a.startsAt)), free = Map.groupBy(slots, (s) => s.start.slice(0, 10));
  const link = (v: View, d: Date) => `/clinic/schedule?view=${v}&date=${key(d)}`;
  const inMonth = (d: Date) => d.getUTCMonth() === date.getUTCMonth();
  const title = view === "day" ? full(date) : view === "week" ? `${short(days[0])} to ${short(days[6])} ${days[6].getUTCFullYear()}` : month(date);
  const shown = days.filter((d) => view !== "month" || inMonth(d)).flatMap((d) => byDay.get(key(d)) ?? []);
  const arrow = "grid size-11 place-items-center rounded-ctl bg-paper ring-1 ring-line hover:ring-deep";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Schedule</h1><p className="mt-1 text-soft">Times are Accra time.</p></div><Link href="/clinic/availability" className="btn btn-line btn-sm">Change availability</Link></div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2"><Link href={link(view, shift(view, date, -1))} aria-label={`Previous ${view}`} className={arrow}><CaretLeft weight="bold" className="size-5" aria-hidden /></Link><Link href={link(view, shift(view, date, 1))} aria-label={`Next ${view}`} className={arrow}><CaretRight weight="bold" className="size-5" aria-hidden /></Link><Link href={link(view, parseDay(undefined))} className="btn btn-line btn-sm">Today</Link></div>
        <nav aria-label="Calendar view" className="grid grid-cols-3 rounded-ctl bg-paper p-1 ring-1 ring-line">{(["day", "week", "month"] as const).map((v) => <Link key={v} href={link(v, date)} aria-current={v === view ? "true" : undefined} className={`grid min-h-11 place-items-center rounded-lg px-4 font-semibold capitalize ${v === view ? "bg-deep text-white" : "hover:bg-mist"}`}>{v}</Link>)}</nav>
      </div>
      <section aria-labelledby="cal" className="rounded-box bg-paper p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 id="cal" className="text-xl">{title}</h2><p className="text-[15px] text-soft">{shown.length} appointment{shown.length === 1 ? "" : "s"}</p></div>

        {view === "day" && (() => {
          const booked = byDay.get(key(date)) ?? [], open = free.get(key(date)) ?? [];
          return booked.length || open.length ? <>
            {booked.length ? <ul className="space-y-3">{booked.map((a) => <li key={a.id}><Link href={toA(a)} className={`flex flex-wrap items-center gap-x-6 gap-y-2 rounded-ctl border-l-4 p-4 hover:ring-1 hover:ring-deep ${TONE[a.status]}`}><strong className="tabular-nums">{time(a.startsAt)} to {time(a.endsAt)}</strong><span className="min-w-0 flex-1"><strong className="block">{a.patient}</strong><span className="text-[15px] text-soft">{a.mode === "VIRTUAL" ? "Online" : `In person${a.location ? `, ${a.location}` : ""}`}</span></span><StatusTag s={a.status} /></Link></li>)}</ul> : <Empty>Nothing booked on this day.</Empty>}
            {open.length > 0 && <div className="mt-6"><h3 className="text-base">Open for booking</h3><ul className="mt-2 flex flex-wrap gap-2">{open.map((s) => <li key={s.start} className="rounded-lg border border-dashed border-soft/50 px-3 py-1.5 text-[15px] tabular-nums text-soft">{time(new Date(s.start))}</li>)}</ul></div>}
          </> : <Empty>Nothing booked, and no open times on this day.</Empty>;
        })()}

        {view === "week" && <ol className="grid grid-cols-[minmax(0,1fr)] gap-x-3 divide-y divide-line lg:grid-cols-7 lg:divide-y-0">{days.map((d) => { const l = byDay.get(key(d)) ?? [], n = free.get(key(d))?.length ?? 0, now = key(d) === today; return <li key={key(d)} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 py-3 lg:grid-cols-[minmax(0,1fr)] lg:content-start lg:py-0">
          <Link href={link("day", d)} aria-label={`${full(d)}, open day view`} aria-current={now ? "date" : undefined} className={`grid content-center justify-items-center self-start rounded-ctl px-2 py-2 leading-tight hover:ring-1 hover:ring-deep ${now ? "bg-deep text-white" : "bg-mist"}`}><span className="text-[14px]">{wd(d)}</span><strong className="text-lg">{d.getUTCDate()}</strong></Link>
          <div className="min-w-0 space-y-2">{l.map((a) => <Entry key={a.id} a={a} small />)}<p className="px-1 text-[14px] text-soft">{n ? `${n} open time${n === 1 ? "" : "s"}` : l.length ? "" : "No appointments"}</p></div></li>; })}</ol>}

        {view === "month" && <div><div aria-hidden className="mb-1 grid grid-cols-7 text-center text-[14px] font-semibold text-soft">{days.slice(0, 7).map((d) => <span key={key(d)}>{wd(d)}</span>)}</div>
          <ol className="grid grid-cols-7 gap-px overflow-hidden rounded-ctl bg-line ring-1 ring-line">{days.map((d) => { const l = byDay.get(key(d)) ?? [], now = key(d) === today; return <li key={key(d)} className={`min-w-0 ${inMonth(d) ? "bg-paper" : "bg-mist"}`}>
            <Link href={link("day", d)} aria-label={`${full(d)}, ${l.length} appointment${l.length === 1 ? "" : "s"}`} aria-current={now ? "date" : undefined} className="block min-h-16 p-1 hover:bg-mist sm:p-1.5 md:min-h-28">
              <span className={`grid size-7 place-items-center rounded-full text-[15px] ${now ? "bg-deep font-bold text-white" : inMonth(d) ? "" : "text-soft"}`}>{d.getUTCDate()}</span>
              {l.length > 0 && <span className="mx-auto mt-0.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-[13px] font-bold text-white md:hidden">{l.length}</span>}
              <span className="mt-1 hidden space-y-1 md:block">{l.slice(0, 2).map((a) => <span key={a.id} className={`block truncate rounded border-l-[3px] px-1.5 py-0.5 text-[13px] ${TONE[a.status]}`}>{time(a.startsAt)} {a.patient.split(" ")[0]}</span>)}{l.length > 2 && <span className="block px-1 text-[13px] text-soft">{l.length - 2} more</span>}</span>
            </Link></li>; })}</ol></div>}
      </section>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-soft">{[["CONFIRMED", "Confirmed"], ["COMPLETED", "Completed"], ["MISSED", "Did not attend"]].map(([k, t]) => <li key={k} className="flex items-center gap-2"><span aria-hidden className={`h-4 w-5 rounded border-l-4 ${TONE[k]}`} />{t}</li>)}<li>Cancelled visits are listed under <Link className="link" href="/clinic/appointments?show=cancelled">Appointments</Link>.</li></ul>
    </div>
  );
}
