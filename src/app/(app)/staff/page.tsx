import { and, count, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { articles, contactMessages, practitioners, topics, users } from "@/db/schema";
import { RowLink } from "@/components/ui";
import { redirect } from "next/navigation";
import { freshness } from "@/server/freshness";
import { requireUser } from "@/server/auth/current";
import { can, isClinician, PERMISSIONS, permissionsOf, ROLES, type Permission } from "@/server/permissions";
export const metadata = { title: "Overview" };
export default async function Page() {
  const { user } = await requireUser();
  if (isClinician(user.role)) redirect("/clinic"); // doctors, radiologists and nurses have their own home
  const n = async (q: PromiseLike<{ n: number }[]>) => (await q)[0].n;
  const work: [Permission, string, string, () => Promise<number>][] = [
    ["messages.handle", "Messages waiting for a reply", "/staff/messages", () => n(db.select({ n: count() }).from(contactMessages).where(isNull(contactMessages.handledAt)))],
    ["content.review", "Encyclopaedia pages waiting for review", "/staff/content?show=waiting", () => n(db.select({ n: count() }).from(articles).where(ne(articles.review, "APPROVED")))],
    ["content.review", "Breast and prostate guides waiting for review", "/staff/content?kind=topic&show=waiting", () => n(db.select({ n: count() }).from(topics).where(ne(topics.review, "APPROVED")))],
    ["content.review", "Medical sources that need a look", "/staff/content/freshness", async () => (await freshness()).attention.length],
    ["practitioners.verify", "Registrations to check", "/staff/people", () => n(db.select({ n: count() }).from(practitioners).where(isNull(practitioners.verifiedAt)))],
    ["staff.manage", "Staff invitations not yet accepted", "/staff/people", () => n(db.select({ n: count() }).from(users).where(eq(users.status, "INVITED")))],
    ["patients.list", "Patient accounts", "/staff/patients", () => n(db.select({ n: count() }).from(users).where(and(eq(users.role, "PATIENT"), eq(users.demo, user.demo))))],
  ];
  const mine = await Promise.all(work.filter(([p]) => can(user.role, p)).map(async ([, t, h, q]) => [t, h, await q()] as const));
  return <div className="space-y-6"><div><h1>Overview</h1><p className="mt-1 text-soft">Signed in as {ROLES[user.role]}</p></div>
    {mine.length > 0 ? <section className="rounded-box bg-paper px-6 py-2 sm:px-8"><ul className="[&>li:first-child>a]:border-t-0">{mine.map(([t, h, c]) => <RowLink key={t} href={h} title={`${t}: ${c}`} />)}</ul></section> : <section className="rounded-box bg-paper p-6 sm:p-8"><h2 className="text-xl">Nothing is waiting for you</h2></section>}
    <section className="rounded-box bg-paper p-6 sm:p-8"><h2 className="text-xl">What your role allows</h2><ul className="mt-3 list-disc space-y-1 pl-5">{permissionsOf(user.role).map((p) => <li key={p}>{PERMISSIONS[p]}</li>)}</ul>{!can(user.role, "records.view_assigned") && <p className="mt-4 text-soft">Your role cannot open medical records.</p>}</section></div>;
}
