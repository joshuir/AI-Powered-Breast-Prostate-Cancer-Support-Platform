import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, Buildings, Certificate, IdentificationCard, MapPin, SealCheck, Translate, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { and, eq } from "drizzle-orm";
import { dataOpen, db } from "@/db";
import { appointments } from "@/db/schema";
import { BookingPicker } from "@/components/booking";
import { Crumbs, JsonLd, abs } from "@/components/ui";
import { CANCERS } from "@/content/cancers";
import { Avatar } from "@/components/avatar";
import { photosOf } from "@/server/photos";
import { current } from "@/server/auth/current";
import { openSlots, specialist } from "@/server/booking";
export const dynamic = "force-dynamic";
const NAME = new Map(CANCERS.map((c) => [c.slug, c.name]));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id, d = /^[0-9a-f-]{36}$/.test(id) ? await specialist(id) : null;
  return d ? { title: `${d.title} ${d.name}, ${d.profession}`, description: d.bio.slice(0, 155), alternates: { canonical: `/specialists/${id}` } } : { title: "Specialist not found" };
}
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ replaces?: string }> }) {
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const s = await current(), d = await specialist(id, s?.user.demo);
  if (!d) notFound();
  const photo = (await photosOf([id])).get(id), patient = s?.stage === "READY" && s.user.role === "PATIENT" ? s.user : null;
  let replaces = (await searchParams).replaces;
  if (replaces && !(patient && /^[0-9a-f-]{36}$/.test(replaces) && (await db.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.id, replaces), eq(appointments.patientId, patient.id), eq(appointments.status, "CONFIRMED")))).length)) replaces = undefined;
  const slots = d ? await openSlots(id) : [], who = `${d.title} ${d.name}`;
  return (<>
    <JsonLd data={{ "@type": "Physician", name: who, description: d.bio, medicalSpecialty: "Oncologic", url: abs(`/specialists/${id}`), availableService: d.cancers.map((c) => ({ "@type": "MedicalTherapy", name: `${NAME.get(c)} care` })) }} />
    <div className="wrap pt-8"><Crumbs items={[["Home", "/"], ["Specialists", "/specialists"]]} here={who} /></div>
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-center gap-5"><Avatar name={d.name} src={photo} size="lg" /><div><h1 className="text-[2rem] leading-tight">{who}</h1><p className="text-lg text-soft">{d.profession}</p>{d.qualifications && <p className="font-semibold">{d.qualifications}</p>}<span className="tag mt-2 bg-sky text-ink"><SealCheck weight="fill" className="size-4" aria-hidden />Registration confirmed</span></div></div>
        <p className="whitespace-pre-line text-lg">{d.bio}</p>
        <dl className="space-y-3 border-t border-line pt-5">
          {d.experienceYears ? <div className="flex gap-3"><Briefcase weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Experience</dt><dd>{d.experienceYears} years in practice</dd></div></div> : null}
          {d.certifications.length > 0 && <div className="flex gap-3"><Certificate weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Certifications</dt><dd>{d.certifications.map((c) => <span key={c} className="block">{c}</span>)}</dd></div></div>}
          {d.affiliations.length > 0 && <div className="flex gap-3"><Buildings weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Hospital affiliations</dt><dd>{d.affiliations.join("; ")}</dd></div></div>}
          <div className="flex gap-3"><IdentificationCard weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Professional registration</dt><dd>{d.registrationBody}, {d.registrationNumber}</dd></div></div>
          {d.inPerson && <div className="flex gap-3"><MapPin weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">In person at</dt><dd>{d.location || "In person"}</dd></div></div>}
          {d.virtual && <div className="flex gap-3"><VideoCamera weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><dd>Online video appointments</dd></div>}
          <div className="flex gap-3"><Translate weight="duotone" className="size-6 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Languages</dt><dd>{d.languages.join(", ")}</dd></div></div>
        </dl>
        <div><h2 className="text-lg">Areas of expertise</h2><ul className="mt-3 flex flex-wrap gap-2">{d.cancers.map((c) => <li key={c}><Link href={`/knowledge/${c}`} className="tag bg-mist text-ink hover:bg-line">{NAME.get(c) ?? c}</Link></li>)}</ul></div>
      </aside>
      <section aria-labelledby="book"><h2 id="book" className="text-[1.7rem]">{replaces ? "Choose a new time" : "Book an appointment"}</h2><p className="mb-6 mt-2 text-soft">This is not for emergencies. If you need urgent help, call <a className="link" href="tel:112">112</a>.</p>
        {dataOpen ? <BookingPicker practitionerId={id} name={who} slots={slots} replaces={replaces} canBook={Boolean(patient)} signInHref="/sign-in" /> : <p className="rounded-box bg-mist p-5">Booking opens when this test version is connected to its database.</p>}
      </section>
    </div>
  </>);
}
