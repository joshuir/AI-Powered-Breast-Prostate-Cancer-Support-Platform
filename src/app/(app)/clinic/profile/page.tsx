import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { practitioners } from "@/db/schema";
import { box } from "@/components/care";
import { Check, Field, Form, Submit } from "@/components/form";
import { saveDoctorProfile } from "@/app/care-actions";
import { CANCERS } from "@/content/cancers";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Public profile" };
export default async function Page() {
  const { user } = await requireUser("records.view_assigned");
  const [p] = await db.select().from(practitioners).where(eq(practitioners.userId, user.id));
  if (!p) return <div className="space-y-6"><h1>Public profile</h1><section className={box}><p>Add your professional registration on <Link className="link" href="/account">My account</Link> first.</p></section></div>;
  const chosen = new Set(p.cancers);
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><h1>Public profile</h1>{p.published && p.verifiedAt && <Link href={`/specialists/${user.id}`} className="btn btn-line btn-sm">See it as patients do</Link>}</div>
      <dl className="grid gap-4 rounded-box bg-paper p-5 sm:grid-cols-3"><div><dt className="text-[15px] text-soft">Registration</dt><dd className="font-semibold">{p.registrationBody}, {p.registrationNumber}</dd></div><div><dt className="text-[15px] text-soft">Profession</dt><dd className="font-semibold">{p.profession}</dd></div><div><dt className="text-[15px] text-soft">Verification</dt><dd className="font-semibold">{p.verifiedAt ? "Confirmed" : "Waiting for a clinical administrator"}</dd></div></dl>
      <p className="rounded-box bg-paper p-5">{p.published && p.verifiedAt ? "Your profile is shown in the specialist directory, and patients can book your open times." : p.verifiedAt ? "Your registration is confirmed. Publish your profile when it is ready." : "You can prepare your profile now. It can be published once a clinical administrator confirms your registration."}</p>
      <section className={box}>
        <Form action={saveDoctorProfile} className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-[160px_1fr]"><Field label="Title" name="title" options={["Dr", "Prof", "Mr", "Mrs", "Ms", "Nurse"]} defaultValue={p.title} /><Field label="Where you see patients" name="location" hint="Hospital or clinic name and town" defaultValue={p.location} /></div>
          <div className="grid gap-5 sm:grid-cols-[1fr_200px]"><Field label="Qualifications" name="qualifications" hint="For example MBChB, FWACS, MSc Oncology" maxLength={200} defaultValue={p.qualifications} /><Field label="Years of experience" name="experienceYears" inputMode="numeric" defaultValue={p.experienceYears?.toString() ?? ""} /></div>
          <Field label="Hospital affiliations" name="affiliations" rows={3} hint="One hospital or clinic per line" defaultValue={p.affiliations.join("\n")} />
          <Field label="About you" name="bio" rows={5} hint="Your training and how you work, in plain words. Up to 800 characters." defaultValue={p.bio} />
          <Field label="Languages" name="languages" hint="Separate with commas, for example English, Twi, Ga" defaultValue={p.languages.join(", ")} />
          <fieldset><legend className="mb-3 font-semibold">Areas of expertise</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{CANCERS.map((c) => <label key={c.slug} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" name="cancers" value={c.slug} defaultChecked={chosen.has(c.slug)} className="size-5 accent-brand" />{c.name}</label>)}</div></fieldset>
          <fieldset><legend className="mb-3 font-semibold">Appointment types</legend><div className="flex flex-wrap gap-6"><label className="flex cursor-pointer items-center gap-3"><input type="checkbox" name="virtual" defaultChecked={p.offersVirtual} className="size-5 accent-brand" />Online (video)</label><label className="flex cursor-pointer items-center gap-3"><input type="checkbox" name="inPerson" defaultChecked={p.offersInPerson} className="size-5 accent-brand" />In person</label></div></fieldset>
          <label className="flex cursor-pointer items-start gap-3 rounded-box bg-mist p-4"><input type="checkbox" name="published" defaultChecked={p.published} className="mt-1 size-5 accent-brand" /><span><strong>Show my profile in the specialist directory</strong><span className="block text-[15px] text-soft">Patients see your name, title, profession, biography, expertise, languages and location.</span></span></label>
          <Submit>Save profile</Submit>
        </Form>
      </section>
    </div>
  );
}
