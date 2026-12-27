import Link from "next/link";
import { ArrowRight, Bell, ChatCircleDots, CalendarBlank, CalendarCheck, CheckCircle, Clock, SealCheck, UserCircleGear, Warning } from "@phosphor-icons/react/dist/ssr";
import { eq } from "drizzle-orm";
import { dataOpen, db } from "@/db";
import { availability } from "@/db/schema";
import { Avatar } from "@/components/avatar";
import { ApptLine, box, Empty, Stat, UrgencyTag } from "@/components/care";
import { day, dayTime } from "@/components/ui";
import { CANCERS } from "@/content/cancers";
import { leadList } from "@/content/reminders";
import { requireUser } from "@/server/auth/current";
import { appointmentsFor, clinic, myNotifications } from "@/server/care";
import { inbox } from "@/server/messages";
import { photosOf } from "@/server/photos";
import { prefsOf } from "@/server/reminders";
export const metadata = { title: "Welcome" };
const NAME = new Map(CANCERS.map((c) => [c.slug, c.name]));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const time = (d: Date) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(d);
const H2 = ({ icon: I, children, more }: { icon: typeof Bell; children: React.ReactNode; more?: [string, string] }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4"><h2 className="flex items-center gap-2 text-xl"><I weight="duotone" className="size-6 text-brand" aria-hidden />{children}</h2>{more && <Link href={more[1]} className="link inline-flex min-h-11 items-center text-[15px]">{more[0]}</Link>}</div>
);

/** The clinician's welcome page: their practice and professional profile. Patient health details stay inside each record. */
export default async function Page() {
  const { user } = await requireUser("records.view_assigned");
  if (!dataOpen) return <div className="space-y-6"><h1>Welcome</h1><section className={box}>The clinic needs the database, which is not connected on this test version yet.</section></div>;
  const [c, all, hours, news, prefs, talks] = await Promise.all([clinic(user), appointmentsFor(user), db.select().from(availability).where(eq(availability.practitionerId, user.id)), myNotifications(user.id), prefsOf(user.id), inbox(user)]);
  const post = talks.filter((t) => t.unread).slice(0, 5);
  const photos = await photosOf([user.id, ...c.patients.map((p) => p.patientId)]);
  const p = c.reg, names = new Map(c.patients.map((x) => [x.patientId, x.name])), mine = all.filter((a) => a.practitionerId === user.id), now = Date.now(), today = new Date().toISOString().slice(0, 10);
  const todays = mine.filter((a) => a.startsAt.toISOString().slice(0, 10) === today && a.status !== "CANCELLED").reverse(), upcoming = mine.filter((a) => a.status === "CONFIRMED" && +a.endsAt > now).reverse(), next = upcoming[0];
  const done = mine.filter((a) => a.status === "COMPLETED"), toClose = mine.filter((a) => a.status === "CONFIRMED" && +a.endsAt < now).length;
  const fresh = upcoming.filter((a) => now - +a.createdAt < 7 * 86_400_000).sort((a, b) => +b.createdAt - +a.createdAt), unread = news.filter((n) => !n.readAt).length;
  const record = (id: string) => (c.verified && names.has(id) ? `/clinic/patients/${id}` : undefined);
  const week = [1, 2, 3, 4, 5, 6, 0].map((d) => [DAYS[d], hours.filter((h) => h.weekday === d).map((h) => `${hhmm(h.startMin)} to ${hhmm(h.endMin)}`).join(", ")] as const);
  const left = todays.filter((a) => a.status === "CONFIRMED" && +a.endsAt > now).length;
  return (
    <div className="space-y-6">
      <section aria-labelledby="hello" className="relative isolate overflow-hidden rounded-box bg-deep p-6 text-white sm:p-8"><div aria-hidden className="kc-grid absolute inset-0 -z-10" />
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center"><Avatar name={user.name} src={photos.get(user.id)} size="xl" className="ring-4 ring-white/90" />
          <div className="min-w-0 flex-1"><h1 id="hello">Welcome, {p?.title ? `${p.title} ` : ""}{user.name}</h1><p className="mt-1 text-lg text-white/80">{[p?.profession, p?.qualifications].filter(Boolean).join(". ")}</p>
            {c.verified && <span className="tag mt-2 bg-sky text-ink"><SealCheck weight="fill" className="size-4" aria-hidden />Registration confirmed</span>}
            <p className="mt-4 max-w-[56ch] text-lg">{left ? `You have ${left} more appointment${left === 1 ? "" : "s"} today.` : "You have no more appointments today."}{next && <> Next: <strong>{dayTime(next.startsAt)}</strong> with {next.patient}.</>}</p>
            <div className="mt-5 flex flex-wrap gap-3"><Link href="/clinic/schedule" className="btn bg-sky text-ink hover:bg-white"><CalendarBlank className="size-5" aria-hidden />Open my schedule</Link><Link href="/clinic/appointments" className="btn bg-white/12 text-white hover:bg-white/20">Manage appointments</Link></div></div></div>
      </section>

      {!p && <p className="flex gap-3 rounded-box bg-alert-tint p-5"><Warning weight="fill" className="mt-0.5 size-6 shrink-0 text-alert" aria-hidden /><span>Add your professional registration on <Link className="link" href="/account">My account</Link>. Patients cannot be assigned to you, and you cannot open records, until a clinical administrator confirms it.</span></p>}
      {p && !c.verified && <p className="rounded-box bg-sky p-5">Your registration is waiting for a clinical administrator to confirm it. Until then, patient records stay closed to you.</p>}
      {toClose > 0 && <p className="rounded-box bg-sky p-5">{toClose} past appointment{toClose === 1 ? " needs" : "s need"} an outcome. <Link className="link !text-ink" href="/clinic/appointments">Record what happened</Link></p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Today" value={todays.length} href="/clinic/schedule?view=day" /><Stat label="Upcoming" value={upcoming.length} href="/clinic/appointments" /><Stat label="Completed" value={done.length} href="/clinic/appointments?show=completed" /><Stat label="My patients" value={c.patients.length} href="#patients" /></div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={box}><H2 icon={CalendarBlank} more={["Day view", "/clinic/schedule?view=day"]}>Today</H2>
            {todays.length ? <ol className="mt-3 space-y-2">{todays.map((a) => <li key={a.id} className={`flex flex-wrap items-center gap-x-5 gap-y-1 rounded-ctl border-l-4 px-4 py-3 ${a.status === "CONFIRMED" ? "border-brand bg-[#e6efff]" : "border-soft bg-mist"}`}><strong className="tabular-nums">{time(a.startsAt)}</strong><span className="min-w-0 flex-1"><strong className="block">{a.patient}</strong><span className="text-[15px] text-soft">{a.mode === "VIRTUAL" ? "Online" : "In person"}</span></span>{a.status === "COMPLETED" && <span className="flex items-center gap-1 text-[15px] text-soft"><CheckCircle weight="fill" className="size-4" aria-hidden />Completed</span>}{a.status === "MISSED" && <span className="text-[15px] text-alert">Did not attend</span>}</li>)}</ol> : <div className="mt-4"><Empty>No appointments today.</Empty></div>}</section>

          <section className={box}><H2 icon={CalendarCheck} more={["All upcoming", "/clinic/appointments"]}>Upcoming consultations</H2>{upcoming.length ? <ul className="mt-2 divide-y divide-line">{upcoming.slice(0, 5).map((a) => <li key={a.id} className="py-3"><ApptLine staff a={a} who={a.patient} href={record(a.patientId)} /></li>)}</ul> : <div className="mt-4"><Empty>No upcoming appointments. Set your opening hours under <Link className="link" href="/clinic/availability">Availability</Link>.</Empty></div>}</section>

          <section className={box}><H2 icon={CalendarCheck}>New bookings this week</H2>{fresh.length ? <ul className="mt-2 divide-y divide-line">{fresh.slice(0, 4).map((a) => <li key={a.id}><Link href={`/clinic/appointments#a-${a.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{a.patient}</strong><span className="text-[15px] text-soft">Booked {day(a.createdAt)} for {dayTime(a.startsAt)}</span></span><ArrowRight className="arrow size-5 shrink-0" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>No new bookings in the last seven days.</Empty></div>}</section>

          <section className={box}><H2 icon={CheckCircle} more={["All completed", "/clinic/appointments?show=completed"]}>Completed appointments</H2>{done.length ? <ul className="mt-2 divide-y divide-line">{done.slice(0, 4).map((a) => <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3"><strong>{a.patient}</strong><span className="text-[15px] text-soft">{dayTime(a.startsAt)}, {a.mode === "VIRTUAL" ? "online" : "in person"}</span></li>)}</ul> : <div className="mt-4"><Empty>None yet.</Empty></div>}</section>
        </div>

        <div className="space-y-6">
          <section className={box}><H2 icon={ChatCircleDots} more={["Open messages", "/clinic/messages"]}>Messages</H2>{post.length ? <ul className="mt-2 divide-y divide-line">{post.map((m) => <li key={m.id}><Link href={`/clinic/messages?with=${m.id}`} className="group flex items-center justify-between gap-3 py-3"><strong>{m.name}</strong><span className="tag bg-sky text-ink">{m.unread} new</span></Link></li>)}</ul> : <div className="mt-4"><Empty>No new messages.</Empty></div>}</section>

          <section className={box}><H2 icon={UserCircleGear} more={["Edit", "/clinic/profile"]}>Professional profile</H2>
            {p ? <div className="mt-3 space-y-5"><div><h3 className="text-base">Biography</h3><p className={`mt-1 ${p.bio ? "" : "text-soft"}`}>{p.bio || "Not written yet."}</p></div>
              <div><h3 className="text-base">Qualifications</h3><p className={`mt-1 ${p.qualifications ? "" : "text-soft"}`}>{p.qualifications || "Not added"}{p.experienceYears ? `. ${p.experienceYears} years in practice.` : ""}</p></div>
              <div><h3 className="text-base">Certifications</h3>{p.certifications.length ? <ul className="mt-1 space-y-1">{p.certifications.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mt-1 text-soft">Not added</p>}</div>
              <div><h3 className="text-base">Areas of expertise</h3>{p.cancers.length ? <p className="mt-2 flex flex-wrap gap-2">{p.cancers.map((x) => <span key={x} className="tag bg-mist text-ink">{NAME.get(x) ?? x}</span>)}</p> : <p className="mt-1 text-soft">Not added</p>}</div>
              <dl className="divide-y divide-line border-t border-line text-[15px]">{[["Registration", `${p.registrationBody}, ${p.registrationNumber}`], ["Works at", p.affiliations.join("; ") || p.location || "Not added"], ["Languages", p.languages.join(", ")], ["Public profile", p.published && p.verifiedAt ? "Shown to patients" : "Hidden"]].map(([t, v]) => <div key={t} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-2.5"><dt className="text-soft">{t}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl></div>
              : <div className="mt-4"><Empty>Add your registration first.</Empty></div>}</section>

          <section className={box}><H2 icon={Clock} more={["Change", "/clinic/availability"]}>Availability</H2><dl className="mt-2 text-[15px]">{week.map(([d, h]) => <div key={d} className="flex justify-between gap-4 py-1.5"><dt className="font-semibold">{d}</dt><dd className={`tabular-nums ${h ? "" : "text-soft"}`}>{h || "Closed"}</dd></div>)}</dl></section>

          <section className={box}><H2 icon={Bell} more={[unread ? `See all (${unread} new)` : "See all", "/account/notifications"]}>Notifications</H2>{news.length ? <ul className="mt-2 divide-y divide-line">{news.slice(0, 4).map((n) => <li key={n.id} className="py-3 text-[15px]"><strong className="block">{!n.readAt && <span className="mr-2 inline-block size-2.5 rounded-full bg-brand"><span className="sr-only">New: </span></span>}{n.title}</strong><span className="text-soft">{n.body}</span></li>)}</ul> : <div className="mt-4"><Empty>No notifications yet.</Empty></div>}
            <p className="mt-3 text-[15px] text-soft">{prefs.minutes.length ? `Appointment reminders: ${leadList(prefs.minutes)} before.` : "Appointment reminders are off."} <Link className="link" href="/account/notifications#reminders">Change</Link></p></section>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <section id="patients" className={`${box} scroll-mt-24`}><h2 className="text-xl">My patients</h2>{c.patients.length ? <ul className="mt-3 divide-y divide-line">{c.patients.map((x) => { const fu = c.due.filter((f) => f.patientId === x.patientId).length, row = <><Avatar name={x.name} src={photos.get(x.patientId)} size="sm" /><span className="min-w-0 flex-1"><strong className="block">{x.name}</strong><span className="text-[15px] text-soft">With you since {day(x.since)}{fu ? `, ${fu} follow-up${fu > 1 ? "s" : ""} due` : ""}</span></span></>; return <li key={x.patientId}>{c.verified ? <Link href={`/clinic/patients/${x.patientId}`} className="group flex items-center gap-3 py-3">{row}<ArrowRight className="arrow size-5" aria-hidden /></Link> : <span className="flex items-center gap-3 py-3">{row}</span>}</li>; })}</ul> : <div className="mt-4"><Empty>No patients yet. Patients appear here when a coordinator assigns them, or when they share their record while booking with you.</Empty></div>}</section>
        <div className="space-y-6"><section id="scans" className={`${box} scroll-mt-24`}><h2 className="text-xl">Scans waiting for feedback</h2>{c.scans.length ? <ul className="mt-3 divide-y divide-line">{c.scans.slice(0, 8).map((s) => <li key={s.id}><Link href={`/clinic/documents/${s.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{s.kind}{s.bodyPart ? `, ${s.bodyPart}` : ""}</strong><span className="text-[15px] text-soft">{names.get(s.patientId)}, added {day(s.createdAt)}{s.slices.length > 1 ? `, ${s.slices.length} files` : ""}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>Nothing waiting. Oldest scans come first.</Empty></div>}</section>
        <section className={box}><h2 className="text-xl">Symptom checks to review</h2>{c.toReview.length ? <ul className="mt-3 divide-y divide-line">{c.toReview.slice(0, 8).map((r) => <li key={r.id}><Link href={`/clinic/assessments/${r.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{names.get(r.patientId)}</strong><span className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-soft"><UrgencyTag u={r.urgency} />{dayTime(r.createdAt)}</span></span><ArrowRight className="arrow size-5" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>Nothing waiting.</Empty></div>}</section></div>
      </div>
    </div>
  );
}
