import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessmentDetail } from "@/components/assessment-view";
import { box } from "@/components/care";
import { Field, Form, Submit } from "@/components/form";
import { reviewAssessment } from "@/app/care-actions";
import { requireUser } from "@/server/auth/current";
import { readAssessment } from "@/server/care";
export const metadata = { title: "Review symptom check" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser("records.view_assigned"), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await readAssessment(id, user);
  if (!d) notFound();
  return (
    <div className="space-y-4"><Link href={`/clinic/patients/${d.row.patientId}`} className="link text-[15px]">Back to the record</Link>
      <AssessmentDetail clinician at={d.row.createdAt} urgency={d.row.urgency} mode={d.row.mode} data={d.data} review={d.reviewNote} reviewer={d.reviewer} reviewedAt={d.row.reviewedAt}>
        <section className={box}><h2 className="text-xl">{d.reviewNote ? "Update your review" : "Your review"}</h2><p className="mt-2 text-soft">The patient sees this, marked as written by you. Explain the next step in plain words.</p>
          <Form action={reviewAssessment} className="mt-4 space-y-4"><input type="hidden" name="id" value={id} /><Field label="Review for the patient" name="note" rows={5} defaultValue={d.reviewNote} /><Submit>Save review</Submit></Form></section>
      </AssessmentDetail>
    </div>
  );
}
