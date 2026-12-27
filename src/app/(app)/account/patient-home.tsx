import Link from "next/link";
import { ArrowRight, Bell, ChatCircleDots, CalendarPlus, CheckCircle, FileArrowUp, FileImage, FilePdf, Heartbeat, IdentificationCard, ListChecks, Stethoscope, UserCircle, VideoCamera, Warning } from "@phosphor-icons/react/dist/ssr";
import { dataOpen } from "@/db";
import { Avatar } from "@/components/avatar";
import { ApptLine, box, Empty, StatusTag, UrgencyTag } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { PhotoPicker } from "@/components/photo-picker";
import { day, dayTime, DoctorBox, DoctorTag, RowLink } from "@/components/ui";
import { UploadForm } from "@/components/upload";
import { groupScans } from "@/lib/scans";
import { endCare, finishFollowUp } from "@/app/care-actions";
import { HEALTH_FIELDS, LIFESTYLE } from "@/content/records";
import { leadList } from "@/content/reminders";
import { myNotifications, record } from "@/server/care";
import { inbox } from "@/server/messages";
import { photosOf } from "@/server/photos";
import { prefsOf } from "@/server/reminders";
import type { User } from "@/server/auth/service";

const H2 = ({ icon: I, children, more }: { icon: typeof Bell; children: React.ReactNode; more?: [string, string] }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4"><h2 className="flex items-center gap-2 text-xl"><I weight="duotone" className="size-6 text-brand" aria-hidden />{children}</h2>{more && <Link href={more[1]} className="link inline-flex min-h-11 items-center text-[15px]">{more[0]}</Link>}</div>
);
const RESOURCES: Record<string, [string, string][]> = {
  "breast-cancer": [["Breast cancer: symptoms and warning signs", "/breast-cancer/symptoms"], ["How breast cancer is diagnosed", "/breast-cancer/diagnosis"], ["Emotional support", "/breast-cancer/emotional-support"]],
  "prostate-cancer": [["Prostate cancer: symptoms and warning signs", "/prostate-cancer/symptoms"], ["The PSA test and its limits", "/prostate-cancer/psa-test"], ["Men’s health and emotional support", "/prostate-cancer/mens-health"]],
};
const SEX = { female: "Female", male: "Male", intersex: "Intersex", not_said: "Not given" } as Record<string, string>;

/** The patient's welcome page: who they are, what happens next, and everything on their record. */
export async function PatientHome({ user }: { user: User }) {
  const first = user.name.split(" ")[0];
  if (!dataOpen) return <div className="space-y-6"><h1>Welcome, {first}</h1><section className={box}><p>Your care tools need the database, which is not connected on this test version yet.</p></section></div>;
  const [r, news, prefs, post] = await Promise.all([record(user.id, { forPatient: true }), myNotifications(user.id), prefsOf(user.id), inbox(user)]);
  const photos = await photosOf([user.id, ...r.care.map((c) => c.practitionerId)]);
  const now = Date.now(), who = (id: string) => r.names.get(id) ?? "your clinician", p = r.profile, h = r.health;
  const upcoming = r.appointments.filter((a) => a.status === "CONFIRMED" && a.endsAt.getTime() > now).reverse(), past = r.appointments.filter((a) => !upcoming.includes(a));
  const next = upcoming[0], open = r.followUps.filter((f) => !f.doneAt), filled = HEALTH_FIELDS.filter(([k]) => h?.[k]).length, unread = news.filter((n) => !n.readAt).length;
  const age = p?.dateOfBirth ? Math.floor((now - Date.parse(p.dateOfBirth)) / 31_557_600_000) : null;

  // What to do next, most important first.
  const waiting = r.assessments.find((a) => !a.reviewedAt && (a.urgency === "EMERGENCY" || a.urgency === "URGENT"));
  const steps: [typeof Bell, string, string, string, boolean?][] = [];
  if (waiting && !next) steps.push([Warning, waiting.urgency === "EMERGENCY" ? "Get emergency care" : "See a doctor soon", waiting.urgency === "EMERGENCY" ? "Your last symptom check found signs that need help now. Call 112 or go to the nearest hospital." : "Your last symptom check advised a prompt visit, and you have nothing booked.", waiting.urgency === "EMERGENCY" ? "/safety" : "/specialists", true]);
  if (next?.mode === "VIRTUAL" && next.startsAt.getTime() - now < 86_400_000) steps.push([VideoCamera, "Get ready for your video call", `${dayTime(next.startsAt)} with ${who(next.practitionerId)}. Check that your camera and sound work.`, "/account/appointments"]);
  if (post.some((c) => c.unread)) steps.push([ChatCircleDots, "Read your new messages", `From ${post.filter((c) => c.unread).map((c) => c.name).join(" and ")}.`, "/account/messages"]);
  for (const f of open.slice(0, 2)) steps.push([ListChecks, f.title, `From your care team, due ${day(new Date(f.dueOn))}.`, "#follow-ups"]);
  if (filled < HEALTH_FIELDS.length) steps.push([Heartbeat, filled ? "Finish your health profile" : "Add your health profile", `${filled} of ${HEALTH_FIELDS.length} sections filled. It helps your doctor assess you accurately.`, "/account/profile#health"]);
  if (!next && !waiting) steps.push([CalendarPlus, "Book an appointment", "Online or in person, with a checked specialist.", "/specialists"]);
  if (!r.documents.length) steps.push([FileArrowUp, "Add your scans and reports", "Keep them in one place, ready for your doctor.", "#documents"]);
  if (!p?.dateOfBirth || !p?.phone) steps.push([IdentificationCard, "Complete your details", "Your date of birth and phone number help clinicians reach the right person.", "/account/profile"]);

  // Everything clinicians have written back, newest first.
  const updates = [
    ...r.assessments.filter((a) => a.reviewedAt).map((a) => ({ id: a.id, at: a.reviewedAt!, title: `Review of your symptom check from ${day(a.createdAt)}`, by: a.reviewedBy ? who(a.reviewedBy) : "A clinician", text: "", href: `/account/assessments/${a.id}` })),
    ...r.documents.flatMap((d) => d.reviews.map((v) => ({ id: v.id, at: v.createdAt, title: `Feedback on your ${d.kind.toLowerCase()}`, by: who(v.authorId), text: v.body, href: `/account/documents/${d.id}/view` }))),
    ...r.notes.map((n) => ({ id: n.id, at: n.createdAt, title: "Consultation note", by: who(n.authorId), text: n.body, href: "" })),
  ].sort((a, b) => +b.at - +a.at);
  const life = h ? [["smoking", "Tobacco"], ["alcohol", "Alcohol"], ["activity", "Activity"]].flatMap(([k, t]) => { const v = (LIFESTYLE[k as "smoking"] as readonly (readonly [string, string])[]).find(([x]) => x === h[k as "smoking"])?.[1]; return v ? [[t, v]] : []; }) : [];
  const basics: [string, string][] = [["Age", age === null ? "" : `${age} years`], ["Sex", p?.sex ? SEX[p.sex] : ""], ["Town or region", p?.region ?? ""], ["Phone", p?.phone ?? ""], ["Height and weight", h?.heightCm && h?.weightKg ? `${h.heightCm} cm, ${h.weightKg} kg` : ""], ["Allergies", h?.allergies ?? ""], ["Medicines", h?.medications ?? ""], ["Conditions", h?.conditions ?? ""], ...(life as [string, string][])];
  const reading = [...new Set(r.care.map((c) => c.area))].flatMap((a) => RESOURCES[a] ?? []).slice(0, 4);
  const links: [string, string][] = [...(reading.length ? reading : [["Knowledge Centre: 30 cancer types", "/knowledge"]] as [string, string][]), ["Find a hospital near you", "/hospitals"], ["What medical words mean", "/dictionary"]];

  return (
    <div className="space-y-6">
      <section aria-labelledby="hello" className="rounded-box bg-[#dbe8ff] p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <PhotoPicker name={user.name} src={photos.get(user.id)} />
          <div className="min-w-0 flex-1"><h1 id="hello">Welcome, {first}</h1>
            <p className="mt-2 max-w-[52ch] text-lg">{next ? <>Your next appointment is on <strong>{dayTime(next.startsAt)}</strong> with {who(next.practitionerId)}, {next.mode === "VIRTUAL" ? "online" : "in person"}.</> : "You have no appointments booked. Everything about your care is on this page."}</p>
            <div className="mt-5 flex flex-wrap gap-3"><Link href="/specialists" className="btn btn-main"><CalendarPlus className="size-5" aria-hidden />Book an appointment</Link><a href="#documents" className="btn btn-line"><FileArrowUp className="size-5" aria-hidden />Add a scan or report</a><Link href="/assessment" className="btn btn-line"><Heartbeat className="size-5" aria-hidden />Check a symptom</Link></div></div>
        </div>
      </section>

      <section className={box} aria-labelledby="next"><h2 id="next" className="text-xl">Recommended next steps</h2>
        {steps.length ? <ul className="mt-4 grid gap-3 md:grid-cols-2">{steps.slice(0, 4).map(([I, t, d, href, alert]) => <li key={t}><Link href={href} className={`group flex h-full items-start gap-3 rounded-ctl p-4 hover:ring-[1.5px] hover:ring-deep ${alert ? "bg-alert-tint" : "bg-mist"}`}><I weight="duotone" className={`mt-0.5 size-6 shrink-0 ${alert ? "text-alert" : "text-brand"}`} aria-hidden /><span className="min-w-0 flex-1"><strong className="block">{t}</strong><span className="text-[15px] text-soft">{d}</span></span><ArrowRight className="arrow mt-1 size-5 shrink-0" aria-hidden /></Link></li>)}</ul>
          : <p className="mt-4 flex items-center gap-2 rounded-ctl bg-mist px-4 py-3"><CheckCircle weight="fill" className="size-5 text-brand" aria-hidden />You are up to date.</p>}</section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={box}><H2 icon={CalendarPlus} more={["Manage appointments", "/account/appointments"]}>Appointments</H2>
            <h3 className="mt-3 text-base">Upcoming</h3>{upcoming.length ? <ul className="divide-y divide-line">{upcoming.slice(0, 3).map((a) => <li key={a.id} className="py-3"><ApptLine a={a} who={who(a.practitionerId)} /></li>)}</ul> : <div className="mt-2"><Empty>No upcoming appointments. <Link className="link" href="/specialists">Find a specialist</Link></Empty></div>}
            <p className="mt-2 text-[15px] text-soft">{prefs.minutes.length ? `We remind you ${leadList(prefs.minutes)} before.` : "Reminders are off."} <Link className="link" href="/account/notifications#reminders">Change reminders</Link></p>
            <h3 className="mt-6 text-base">Consultation history</h3>{past.length ? <ul className="divide-y divide-line">{past.slice(0, 4).map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"><span className="min-w-0"><strong className="block">{day(a.startsAt)}</strong><span className="text-[15px] text-soft">{who(a.practitionerId)}, {a.mode === "VIRTUAL" ? "online" : "in person"}{a.reason && `. ${a.reason}`}</span></span><StatusTag s={a.status} /></li>)}</ul> : <p className="mt-1 text-soft">Your past visits will be listed here.</p>}</section>

          <section className={box}><H2 icon={Stethoscope}>Diagnostic updates and notes</H2>
            {updates.length ? <div className="mt-4 space-y-4">{updates.slice(0, 5).map((u) => <DoctorBox key={u.id}><DoctorTag>{u.by}, {day(u.at)}</DoctorTag><h3 className="mt-3 text-base">{u.title}</h3>{u.text && <p className="mt-1 whitespace-pre-line">{u.text}</p>}{u.href && <Link href={u.href} className="link mt-1 inline-flex min-h-11 items-center text-[15px]">{u.text ? "See the document" : "Read the review"}</Link>}</DoctorBox>)}</div> : <div className="mt-4"><Empty>When a doctor reviews your symptom checks, scans or reports, their words appear here.</Empty></div>}</section>

          <section id="documents" className={`${box} scroll-mt-24`}><H2 icon={FileImage} more={["All documents", "/account/documents"]}>Scans, reports and documents</H2>
            {r.documents.length > 0 && <ul className="mt-3 grid gap-3 sm:grid-cols-2">{groupScans(r.documents).slice(0, 4).map((d) => { const I = d.mime === "application/pdf" ? FilePdf : FileImage; return <li key={d.id}><Link href={`/account/documents/${d.id}/view`} className="flex h-full items-start gap-3 rounded-ctl bg-mist p-4 hover:ring-[1.5px] hover:ring-deep"><I weight="duotone" className="size-7 shrink-0 text-brand" aria-hidden /><span className="min-w-0"><strong className="block">{d.kind}{d.bodyPart ? `, ${d.bodyPart}` : ""}</strong><span className="text-[15px] text-soft">Added {day(d.createdAt)}</span>{d.reviews.length > 0 && <span className="tag mt-1.5 bg-deep text-white">Doctor feedback</span>}</span></Link></li>; })}</ul>}
            <div className="mt-6 border-t border-line pt-5"><h3 className="mb-4 text-base">Add a scan or report</h3><UploadForm compact /></div></section>
        </div>

        <div className="space-y-6">
          <section className={box}><H2 icon={UserCircle} more={["Edit", "/account/profile"]}>My details</H2>
            <dl className="mt-3 divide-y divide-line">{[["Name", user.name] as [string, string], ...basics].map(([t, v]) => <div key={t} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-2.5 text-[15px]"><dt className="text-soft">{t}</dt><dd className={`break-words ${v ? "font-semibold" : "text-soft"}`}>{v || "Not added"}</dd></div>)}</dl></section>

          <section id="follow-ups" className={`${box} scroll-mt-24`}><H2 icon={ListChecks}>Follow-ups</H2>
            {open.length ? <ul className="mt-3 divide-y divide-line">{open.map((f) => <li key={f.id} className="py-3"><strong className="block">{f.title}</strong><span className="block text-[15px] text-soft">Due {day(new Date(f.dueOn))}{f.detail && `. ${f.detail}`}</span><form action={finishFollowUp} className="mt-2"><input type="hidden" name="id" value={f.id} /><button className="btn btn-line btn-sm">Mark as done<span className="sr-only">: {f.title}</span></button></form></li>)}</ul> : <div className="mt-4"><Empty>Nothing to do right now.</Empty></div>}</section>

          <section className={box}><H2 icon={Bell} more={[unread ? `See all (${unread} new)` : "See all", "/account/notifications"]}>Notifications</H2>
            {news.length ? <ul className="mt-2 divide-y divide-line">{news.slice(0, 3).map((n) => <li key={n.id} className="py-3 text-[15px]"><strong className="block">{!n.readAt && <span className="mr-2 inline-block size-2.5 rounded-full bg-brand"><span className="sr-only">New: </span></span>}{n.title}</strong><span className="text-soft">{n.body}</span></li>)}</ul> : <div className="mt-4"><Empty>No notifications yet.</Empty></div>}</section>

          <section className={box}><H2 icon={Heartbeat} more={["See all", "/account/assessments"]}>Symptom checks</H2>
            {r.assessments.length ? <ul className="mt-2 divide-y divide-line">{r.assessments.slice(0, 2).map((a) => <li key={a.id}><Link href={`/account/assessments/${a.id}`} className="group flex items-center justify-between gap-3 py-3"><span><strong className="block">{day(a.createdAt)}</strong><span className="mt-1 flex flex-wrap gap-2"><UrgencyTag u={a.urgency} />{a.reviewedAt ? <span className="tag bg-deep text-white">Reviewed</span> : <span className="tag bg-mist text-soft">Not reviewed yet</span>}</span></span><ArrowRight className="arrow size-5 shrink-0" aria-hidden /></Link></li>)}</ul> : <div className="mt-4"><Empty>No symptom checks yet.</Empty></div>}</section>

          <section className={box}><h2 className="text-xl">My care team</h2>
            {r.care.length ? <ul className="mt-3 divide-y divide-line">{r.care.map((c) => <li key={c.id} className="flex items-start gap-3 py-3"><Avatar name={(r.names.get(c.practitionerId) ?? "").replace(/^\S+ /, "")} src={photos.get(c.practitionerId)} /><span className="min-w-0 flex-1"><strong className="block">{r.names.get(c.practitionerId)}</strong><span className="block text-[15px] text-soft">{c.profession ?? "Clinician"}</span><Link href={`/account/messages?with=${c.practitionerId}`} className="link inline-flex min-h-11 items-center gap-1.5 text-[15px]"><ChatCircleDots className="size-5" aria-hidden />Send a message<span className="sr-only"> to {r.names.get(c.practitionerId)}</span></Link><details><summary className="link min-h-11 cursor-pointer content-center text-[15px]">Stop sharing<span className="sr-only"> with {r.names.get(c.practitionerId)}</span></summary><form action={endCare}><input type="hidden" name="id" value={c.id} /><p className="text-[15px]">They will no longer see your record. Your appointments stay booked.</p><button className="btn btn-line btn-sm mt-2">Stop sharing my record</button></form></details></span></li>)}</ul>
              : <div className="mt-4"><Empty>No clinician can see your record yet. When you book, you can choose to share it with your specialist.</Empty></div>}</section>

          <section className={box}><h2 className="text-xl">Helpful reading</h2><ul className="mt-2 [&>li:first-child>a]:border-t-0">{links.map(([t, u]) => <RowLink key={u} href={u} title={t} />)}</ul></section>
        </div>
      </div>
    </div>
  );
}
