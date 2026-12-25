import { notFound } from "next/navigation";
import { AssessmentDetail } from "@/components/assessment-view";
import { requireUser } from "@/server/auth/current";
import { readAssessment } from "@/server/care";
export const metadata = { title: "Symptom check" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser(), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id) || user.role !== "PATIENT") notFound();
  const d = await readAssessment(id, user);
  if (!d) notFound();
  return <AssessmentDetail at={d.row.createdAt} urgency={d.row.urgency} mode={d.row.mode} data={d.data} review={d.reviewNote} reviewer={d.reviewer} reviewedAt={d.row.reviewedAt} />;
}
