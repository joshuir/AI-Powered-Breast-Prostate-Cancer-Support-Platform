import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { careAssignments, practitioners, specialties, users } from "@/db/schema";
import { box, Empty } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { day } from "@/components/ui";
import { assignCare, endCare } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
import { namesOf } from "@/server/booking";
export const metadata = { title: "Care team" };

/** Coordinators manage who looks after a patient. They never see the medical record itself. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user: me } = await requireUser("care.assign");
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(and(eq(users.id, id), eq(users.role, "PATIENT"), eq(users.demo, me.demo)));
  if (!p) notFound();
  const [team, docs, areas] = await Promise.all([
    db.select({ id: careAssignments.id, doc: careAssignments.practitionerId, since: careAssignments.startedAt, area: specialties.name }).from(careAssignments).innerJoin(specialties, eq(specialties.id, careAssignments.specialtyId)).where(and(eq(careAssignments.patientId, id), isNull(careAssignments.endedAt))),
    db.select({ id: users.id, name: users.name, title: practitioners.title, profession: practitioners.profession }).from(practitioners).innerJoin(users, eq(users.id, practitioners.userId)).where(and(isNotNull(practitioners.verifiedAt), eq(users.status, "ACTIVE"), eq(users.demo, me.demo))).orderBy(asc(users.name)),
    db.select({ id: specialties.id, name: specialties.name }).from(specialties).orderBy(asc(specialties.name)),
  ]);
  const names = await namesOf(team.map((t) => t.doc)), taken = new Set(team.map((t) => t.doc));
  const free = docs.filter((d) => !taken.has(d.id));
  return (
    <div className="space-y-6"><div><Link href="/staff/patients" className="link text-[15px]">Patients</Link><h1 className="mt-2">{p.name}</h1><p className="mt-1 text-soft">{p.email}. Medical records are not shown here.</p></div>
      <section className={box}><h2 className="text-xl">Care team</h2>{team.length ? <ul className="mt-4 divide-y divide-line">{team.map((t) => <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong className="block">{names.get(t.doc)}</strong><span className="text-[15px] text-soft">{t.area} · since {day(t.since)}</span></span><form action={endCare}><input type="hidden" name="id" value={t.id} /><button className="btn btn-line btn-sm">End assignment</button></form></li>)}</ul> : <div className="mt-4"><Empty>No clinician is assigned.</Empty></div>}</section>
      <section className={box}><h2 className="text-xl">Assign a clinician</h2><p className="mb-5 mt-2 text-soft">Only clinicians whose registration is confirmed are listed. The clinician can open this patient&apos;s record until the assignment ends.</p>
        {free.length ? <Form action={assignCare} className="grid gap-5 md:grid-cols-2"><input type="hidden" name="patientId" value={id} /><Field label="Clinician" name="practitionerId" options={free.map((d) => [d.id, `${d.title} ${d.name}, ${d.profession}`] as [string, string])} /><Field label="Area of care" name="specialtyId" options={areas.map((a) => [a.id, a.name] as [string, string])} /><div><Submit>Assign</Submit></div></Form> : <Empty>No other confirmed clinicians are available.</Empty>}</section>
    </div>
  );
}
