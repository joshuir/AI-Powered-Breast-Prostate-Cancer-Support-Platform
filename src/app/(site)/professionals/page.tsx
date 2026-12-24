import Link from "next/link";
import { PageHead } from "@/components/ui";
import { getItems, getSpecialties } from "@/server/content";
export const metadata = { title: "For cancer specialists and nurses", description: "Which specialists the platform supports, and how registration checks and patient assignment work.", alternates: { canonical: "/professionals" } };
export default async function Page() {
  const specs = await getSpecialties(), items = await Promise.all(specs.map((s) => getItems(s.id)));
  return (<>
    <PageHead title="For medical professionals" crumbs={[["Home", "/"]]}>Review cases with the patient’s own words, records and AI notes side by side.</PageHead>
    <section className="wrap grid gap-px overflow-hidden pb-16 md:grid-cols-2 md:gap-6">{specs.map((s, i) => <div key={s.id} className={`theme-${s.theme} rounded-box p-7 lg:p-10`} style={{ background: "var(--tint)", color: "var(--dark)" }}><h2 className="text-[1.6rem]">{s.name}</h2><ul className="mt-5 grid gap-x-8 sm:grid-cols-2">{items[i].filter((x) => x.kind === "practitioner_type").map((x) => <li key={x.id} className="border-t border-current/20 py-3">{x.label}</li>)}</ul></div>)}</section>
    <section className="bg-mist"><div className="wrap sect"><h2>Joining the clinical team</h2><ol className="mt-10 grid gap-10 md:grid-cols-3">{[["Invitation", "An administrator sends you a staff invitation. There is no public sign-up for clinicians."], ["Two-step sign-in", "You need a password and a code from your phone each time you sign in."], ["Registration check", "A clinical administrator checks your registration with your professional body before you can open any patient record."]].map(([t, d], i) => <li key={t} className="border-t-2 border-brand pt-5"><h3>{i + 1}. {t}</h3><p className="mt-2 text-soft">{d}</p></li>)}</ol><Link href="/contact" className="btn btn-main mt-12">Ask about joining</Link></div></section>
  </>);
}
