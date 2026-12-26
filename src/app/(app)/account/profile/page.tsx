import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consents, profiles } from "@/db/schema";
import { Field, Form, Submit } from "@/components/form";
import { box } from "@/components/care";
import { day } from "@/components/ui";
import { saveProfile } from "@/app/care-actions";
import { PhotoPicker } from "@/components/photo-picker";
import { photosOf } from "@/server/photos";
import { requireUser } from "@/server/auth/current";
import { ROLES } from "@/server/permissions";
import { open } from "@/server/auth/crypto";
import { HealthForm } from "./health-form";
import type { Health } from "@/content/records";
export const metadata = { title: "Profile and health" };
export default async function Page({ searchParams }: { searchParams: Promise<{ withdrawn?: string }> }) {
  const { user } = await requireUser(), sp = await searchParams;
  const [[p], given] = await Promise.all([db.select().from(profiles).where(eq(profiles.userId, user.id)), db.select().from(consents).where(eq(consents.userId, user.id)).orderBy(desc(consents.givenAt))]);
  const photo = (await photosOf([user.id])).get(user.id);
  const agreed = given.some((c) => c.kind === "health_data" && !c.withdrawnAt);
  let health: Partial<Health> | null = null;
  if (p?.health) { try { health = JSON.parse(open(p.health)); } catch { health = null; } }
  return (
    <div className="space-y-6"><h1>Profile and health</h1>
      <section className={`${box} flex flex-wrap items-center gap-6`}><PhotoPicker name={user.name} src={photo} /><p className="max-w-[44ch] text-soft">Add a photo if you like. Only you and the clinicians looking after you can see it.</p></section>
      {user.role === "PATIENT" && <section className={box}><h2 className="text-xl">About you</h2><p className="mb-5 mt-2 max-w-[60ch] text-soft">Helps clinicians identify you and contact you. Shared only with clinicians you choose.</p>
        <Form action={saveProfile} className="grid gap-5 sm:grid-cols-2"><Field label="Date of birth" name="dateOfBirth" type="date" defaultValue={p?.dateOfBirth ?? ""} /><Field label="Sex recorded at birth" name="sex" options={[["female", "Female"], ["male", "Male"], ["intersex", "Intersex"], ["not_said", "Prefer not to say"]]} defaultValue={p?.sex ?? ""} /><Field label="Phone number" name="phone" type="tel" autoComplete="tel" hint="Optional. For appointment calls." defaultValue={p?.phone ?? ""} /><Field label="Region or town" name="region" autoComplete="address-level1" defaultValue={p?.region ?? ""} /><div><Submit>Save profile</Submit></div></Form></section>}
      {user.role === "PATIENT" && <HealthForm health={health} agreed={agreed} updated={p?.healthUpdatedAt ?? null} withdrawn={sp.withdrawn === "1"} />}
      <section className={box}><h2 className="text-xl">Your details</h2><dl className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{[["Name", user.name], ["Email", user.email], ["Account type", ROLES[user.role]], ["Created", day(user.createdAt)]].map(([a, b]) => <div key={a} className="min-w-0"><dt className="text-[15px] text-soft">{a}</dt><dd className="break-words font-semibold">{b}</dd></div>)}</dl></section>
      {user.demo ? <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">This demo account is shared, so its password and sign-in settings cannot be changed.</p></section> : <section className={box}><h2 className="text-xl">Sign-in security</h2><p className="mt-2">{user.mfaEnabledAt ? `Two-step sign-in has been on since ${day(user.mfaEnabledAt)}.` : "Two-step sign-in is off. Turning it on protects your account even if someone learns your password."}</p><div className="mt-5 flex flex-wrap gap-3">{!user.mfaEnabledAt && <Link className="btn btn-main" href="/two-step/set-up">Turn on two-step sign-in</Link>}<Link className="btn btn-line" href="/forgot-password">Change password</Link></div></section>}
      <section className={box}><h2 className="text-xl">Your information</h2>{given.length > 0 && <ul className="mt-3 text-soft">{given.map((c) => <li key={c.id}>{c.kind === "terms" ? "Terms of service" : "Storing your health profile"}: agreed {day(c.givenAt)}{c.withdrawnAt ? `, withdrawn ${day(c.withdrawnAt)}` : ""}</li>)}</ul>}<p className="mt-3 max-w-[60ch]">Download everything held in your account, including symptom checks, appointments and notes, or <Link className="link" href="/contact">ask us to correct or delete it</Link>.</p><a className="btn btn-line mt-5" href="/account/data" download>Download my information</a></section>
    </div>
  );
}
