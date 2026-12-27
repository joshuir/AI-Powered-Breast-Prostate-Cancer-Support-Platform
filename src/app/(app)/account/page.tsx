import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consents, practitioners } from "@/db/schema";
import { Field, Form, Submit } from "@/components/form";
import { day } from "@/components/ui";
import { saveRegistration } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { can, ROLES } from "@/server/permissions";
import { PatientHome } from "./patient-home";
export const metadata = { title: "My account" };
export default async function Page() {
  const { user } = await requireUser(), clinician = can(user.role, "records.view_assigned");
  if (user.role === "PATIENT") return <PatientHome user={user} />;
  const [given, [reg]] = await Promise.all([db.select().from(consents).where(eq(consents.userId, user.id)).orderBy(desc(consents.givenAt)), db.select().from(practitioners).where(eq(practitioners.userId, user.id))]);
  const box = "rounded-box bg-paper p-6 sm:p-8";
  return (
    <div className="space-y-6"><h1>My account</h1>
      <section className={box}><h2 className="text-xl">Your details</h2><dl className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{[["Name", user.name], ["Email", user.email], ["Account type", ROLES[user.role]], ["Created", day(user.createdAt)]].map(([a, b]) => <div key={a} className="min-w-0"><dt className="text-[15px] text-soft">{a}</dt><dd className="break-words font-semibold">{b}</dd></div>)}</dl></section>
      {clinician && <section className={box}><h2 className="text-xl">Professional registration</h2><p className="mb-5 mt-2">{reg?.verifiedAt ? `Confirmed on ${day(reg.verifiedAt)}. Changing it means it must be checked again.` : reg ? "Waiting for a clinical administrator to check it." : "Add this so you can be assigned patients."}</p><Form action={saveRegistration} className="grid gap-5 sm:max-w-md"><Field label="Profession" name="profession" defaultValue={reg?.profession} /><Field label="Registration body" name="registrationBody" defaultValue={reg?.registrationBody} /><Field label="Registration number" name="registrationNumber" defaultValue={reg?.registrationNumber} /><Submit>Save registration</Submit></Form></section>}
      {user.demo ? <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">This demo account is shared, so its password and sign-in settings cannot be changed.</p></section> : <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">{user.mfaEnabledAt ? `Two-step sign-in has been on since ${day(user.mfaEnabledAt)}.` : "Two-step sign-in is off. Turning it on protects your account even if someone learns your password."}</p><div className="mt-5 flex flex-wrap gap-3">{!user.mfaEnabledAt && <Link className="btn btn-main" href="/two-step/set-up">Turn on two-step sign-in</Link>}<Link className="btn btn-line" href="/forgot-password">Change password</Link></div></section>}
      <section className={box}><h2 className="text-xl">Your information</h2>{given.length > 0 && <ul className="mt-3 text-soft">{given.map((c) => <li key={c.id}>{c.kind === "terms" ? "Terms of service" : "Storing health details"}: agreed {day(c.givenAt)}</li>)}</ul>}<p className="mt-3 max-w-[60ch]">Download what is held in your account, or <Link className="link" href="/contact">ask us to correct it</Link>. Staff accounts are closed by an administrator, because records keep the name of the person who wrote them.</p><a className="btn btn-line mt-5" href="/account/data" download>Download my information</a></section>
    </div>
  );
}
