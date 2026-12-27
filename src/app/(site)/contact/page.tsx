import { PageHead } from "@/components/ui";
import { Field, Form, Submit } from "@/components/form";
import { contact } from "@/app/actions";
import { accountsOpen } from "@/db";
import { settings } from "@/server/cms";
import { BRAND } from "@/content/brand";
export const metadata = { title: "Contact and support", description: "Send the support team a message about your account or the platform.", alternates: { canonical: "/contact" } };
export default async function Page() {
  const site = await settings(), reach = ([["Email", site["contact.email"], `mailto:${site["contact.email"]}`], ["Phone", site["contact.phone"], `tel:${site["contact.phone"].replace(/[^+\d]/g, "")}`], ["Address", site["contact.address"], ""]] as const).filter(([, v]) => v);
  return (<><PageHead title="Contact and support" crumbs={[["Home", "/"]]}>For help with accounts, the website or working with us.</PageHead>
    <div className="wrap grid gap-14 pb-24 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-24">
      {!accountsOpen ? <div className="rounded-box bg-mist p-8"><h2 className="text-2xl">Messages open soon</h2><p className="mt-2">This test version cannot save messages yet, so the form is closed.</p></div> : <Form action={contact} done={<div className="rounded-box bg-mist p-8"><h2 className="text-2xl">Message sent</h2><p className="mt-2">The support team can now see it.</p></div>}>
        <Field label="Your name" name="name" autoComplete="name" /><Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Subject" name="topic" options={["Account help", "Website problem", "Working with us", "Privacy request", "Something else"]} />
        <Field label="Message" name="message" rows={6} hint="Please leave out medical details. Support staff are not clinicians." />
        <div className="hidden" aria-hidden><input name="website" tabIndex={-1} autoComplete="off" /></div>
        <Submit className="btn btn-main w-full sm:w-auto">Send message</Submit>
      </Form>}
      <aside className="space-y-8">{reach.length > 0 && <div><h2 className="text-xl">Reach us</h2><dl className="mt-2 space-y-1">{reach.map(([t, v, h]) => <div key={t}><dt className="inline text-soft">{t}: </dt><dd className="inline whitespace-pre-line">{h ? <a className="link" href={h}>{v}</a> : v}</dd></div>)}</dl></div>}<div><h2 className="text-xl">Emergencies</h2><p className="mt-2 max-w-[42ch]">Call <a className="link" href={`tel:${BRAND.emergency}`}>{BRAND.emergency}</a> in Ghana or go to the nearest hospital. This form is not for urgent help.</p></div><div><h2 className="text-xl">Medical questions</h2><p className="mt-2 max-w-[42ch]">Support cannot give medical advice. If a symptom worries you, see a health worker.</p></div></aside>
    </div></>);
}
