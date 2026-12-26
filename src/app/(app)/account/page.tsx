import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consents, practitioners } from "@/db/schema";
import { Field, Form, Submit } from "@/components/form";
import { day, RowLink } from "@/components/ui";
import { saveRegistration } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { can, isStaff, ROLES } from "@/server/permissions";
import { getSpecialties } from "@/server/content";
import { PatientHome } from "./patient-home";
export const metadata = { title: "My account" };
export default async function Page() {
  const { user } = await requireUser(), clinician = can(user.role, "records.view_assigned");
  if (user.role === "PATIENT") return <PatientHome user={user} />;
  const [given, [reg], specs] = await Promise.all([db.select().from(consents).where(eq(consents.userId, user.id)).orderBy(desc(consents.givenAt)), db.select().from(practitioners).where(eq(practitioners.userId, user.id)), getSpecialties()]);
  const box = "rounded-box bg-paper p-6 sm:p-8";
  return (
    <div className="space-y-6"><h1>{isStaff(user.role) ? "My account" : `Hello, ${user.name.split(" ")[0]}`}</h1>
      {!isStaff(user.role) && <section className={`${box} border-[1.5px] border-dashed border-brand/50`}><h2 className="text-xl">Your care tools are being built</h2><p className="mt-2 max-w-[60ch]">Records, symptom assessment, appointments and messages will appear here once they are tested. If you are worried about a symptom now, see a health worker.</p><ul className="mt-5 border-b border-line">{specs.map((s) => <RowLink key={s.id} href={`/${s.slug}/symptoms`} title={`${s.name}: symptoms and warning signs`} />)}</ul></section>}
      <section className={box}><h2 className="text-xl">Your details</h2><dl className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{[["Name", user.name], ["Email", user.email], ["Account type", ROLES[user.role]], ["Created", day(user.createdAt)]].map(([a, b]) => <div key={a} className="min-w-0"><dt className="text-[15px] text-soft">{a}</dt><dd className="break-words font-semibold">{b}</dd></div>)}</dl></section>
      {clinician && <section className={box}><h2 className="text-xl">Professional registration</h2><p className="mb-5 mt-2">{reg?.verifiedAt ? `Confirmed on ${day(reg.verifiedAt)}. Changing it means it must be checked again.` : reg ? "Waiting for a clinical administrator to check it." : "Add this so you can be assigned patients."}</p><Form action={saveRegistration} className="grid gap-5 sm:max-w-md"><Field label="Profession" name="profession" defaultValue={reg?.profession} /><Field label="Registration body" name="registrationBody" defaultValue={reg?.registrationBody} /><Field label="Registration number" name="registrationNumber" defaultValue={reg?.registrationNumber} /><Submit>Save registration</Submit></Form></section>}
      {user.demo ? <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">This demo account is shared, so its password and sign-in settings cannot be changed.</p></section> : <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">{user.mfaEnabledAt ? `Two-step sign-in has been on since ${day(user.mfaEnabledAt)}.` : "Two-step sign-in is off. Turning it on protects your account even if someone learns your password."}</p><div className="mt-5 flex flex-wrap gap-3">{!user.mfaEnabledAt && <Link className="btn btn-main" href="/two-step/set-up">Turn on two-step sign-in</Link>}<Link className="btn btn-line" href="/forgot-password">Change password</Link></div></section>}
      <section className={box}><h2 className="text-xl">Your information</h2>{given.length > 0 && <ul className="mt-3 text-soft">{given.map((c) => <li key={c.id}>{c.kind === "terms" ? "Terms of service" : "Use of health details"}: agreed {day(c.givenAt)}</li>)}</ul>}<p className="mt-3 max-w-[60ch]">Download what is held in your account, or <Link className="link" href="/contact">ask us to correct or delete it</Link>.</p><a className="btn btn-line mt-5" href="/account/data" download>Download my information</a></section>
    </div>
  );
}
