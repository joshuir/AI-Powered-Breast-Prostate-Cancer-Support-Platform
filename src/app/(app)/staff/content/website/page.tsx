import { saveSite } from "@/app/cms-actions";
import { ContentTabs } from "@/components/content-tabs";
import { Field, Form, Submit } from "@/components/form";
import { requireUser } from "@/server/auth/current";
import { SETTINGS, settings } from "@/server/cms";
export const metadata = { title: "Website words" };
export default async function Page() {
  await requireUser("content.edit"); const now = await settings();
  return <div className="space-y-6"><div><h1>Website words</h1><p className="mt-1 max-w-[62ch] text-soft">The announcement, the home page heading and the contact details. An empty box brings back the standard words.</p></div><ContentTabs on="website" edit />
    <section className="max-w-[720px] rounded-box bg-paper p-6 sm:p-8"><Form action={saveSite}>{SETTINGS.map((s) => <Field key={s.key} name={s.key} label={s.label} hint={s.hint} rows={s.rows} defaultValue={now[s.key]} />)}<Submit>Save</Submit></Form></section></div>;
}
