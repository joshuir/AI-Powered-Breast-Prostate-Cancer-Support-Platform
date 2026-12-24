import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { specialties, topics, users } from "@/db/schema";
import { approveTopic } from "@/app/actions";
import { day } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Medical content" };
export default async function Page() {
  await requireUser("content.review");
  const rows = await db.select().from(topics).innerJoin(specialties, eq(specialties.id, topics.specialtyId)).leftJoin(users, eq(users.id, topics.reviewedBy)).orderBy(asc(specialties.sort), asc(topics.sort));
  return <div className="space-y-6"><div><h1>Medical content</h1><p className="mt-1 max-w-[62ch] text-soft">Read each page and its sources before approving it. Approval shows your name on the page and lets search engines list it after launch.</p></div><ul className="rounded-box bg-paper px-5 sm:px-8 [&>li:first-child]:border-t-0">{rows.map(({ topics: t, specialties: s, users: u }) => <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4"><div><Link className="link" href={`/${s.slug}/${t.slug}`}>{t.title}</Link><span className="block text-[15px] text-soft">{t.review === "APPROVED" ? `Approved by ${u?.name}, ${day(t.reviewedAt!)}` : t.review === "OUTDATED" ? "Needs another review" : "Waiting for review"}</span></div><form action={approveTopic}><input type="hidden" name="id" value={t.id} /><button name="do" value={t.review === "APPROVED" ? "outdate" : "approve"} className="btn btn-line btn-sm">{t.review === "APPROVED" ? "Mark for another review" : "Approve"}</button></form></li>)}</ul></div>;
}
