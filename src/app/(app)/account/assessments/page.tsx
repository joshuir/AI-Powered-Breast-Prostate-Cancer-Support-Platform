import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assessments } from "@/db/schema";
import { box, Empty, UrgencyTag } from "@/components/care";
import { dayTime } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "My symptom checks" };
export default async function Page() {
  const { user } = await requireUser();
  const rows = user.role === "PATIENT" ? await db.select({ id: assessments.id, urgency: assessments.urgency, mode: assessments.mode, createdAt: assessments.createdAt, reviewedAt: assessments.reviewedAt }).from(assessments).where(eq(assessments.patientId, user.id)).orderBy(desc(assessments.createdAt)) : [];
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><h1>Symptom checks</h1><Link href="/assessment" className="btn btn-main">New symptom check</Link></div>
      <section className={box}>{rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id}><Link href={`/account/assessments/${r.id}`} className="group flex items-center justify-between gap-3 py-4"><span><strong className="block">{dayTime(r.createdAt)}</strong><span className="mt-1 flex flex-wrap gap-2"><UrgencyTag u={r.urgency} />{r.reviewedAt ? <span className="tag bg-deep text-white">Reviewed by a doctor</span> : <span className="tag bg-mist text-soft">Not reviewed yet</span>}<span className="tag bg-mist text-soft">{r.mode === "ai" ? "AI explanation" : "Fixed explanation"}</span></span></span><ArrowRight className="arrow size-5 shrink-0" aria-hidden /></Link></li>)}</ul> : <Empty>You have not saved a symptom check yet.</Empty>}</section>
    </div>
  );
}
