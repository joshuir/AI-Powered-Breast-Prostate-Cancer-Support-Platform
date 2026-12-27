import { eq } from "drizzle-orm";
import { dataOpen, db } from "@/db";
import { auditLog, consents, practitioners } from "@/db/schema";
import { audit } from "@/server/audit";
import { requireUser } from "@/server/auth/current";
import { readAssessment, record } from "@/server/care";
import { allLines, inbox } from "@/server/messages";

/** A person's own information as one file. Patients get their health record too, opened. Files are listed, not included. */
export async function GET() {
  const { user } = await requireUser();
  const [agreed, registration, activity] = await Promise.all([db.select().from(consents).where(eq(consents.userId, user.id)), db.select().from(practitioners).where(eq(practitioners.userId, user.id)), db.select({ action: auditLog.action, at: auditLog.createdAt }).from(auditLog).where(eq(auditLog.actorId, user.id))]);
  let health: object | undefined;
  if (user.role === "PATIENT" && dataOpen) {
    const r = await record(user.id, { forPatient: true }), name = (id: string | null | undefined) => (id ? r.names.get(id) ?? null : null);
    const checks = await Promise.all(r.assessments.map((a) => readAssessment(a.id, user)));
    health = {
      profile: r.profile && { dateOfBirth: r.profile.dateOfBirth, sex: r.profile.sex, phone: r.profile.phone, region: r.profile.region, contact: r.contact },
      healthProfile: r.health, healthProfileUpdated: r.profile?.healthUpdatedAt ?? null,
      symptomChecks: checks.flatMap((c) => (c ? [{ at: c.row.createdAt, urgency: c.row.urgency, explainedBy: c.row.mode, answers: c.data.answers, result: c.data.engine, explanation: c.data.text, doctorReview: c.reviewNote || null, reviewedBy: c.reviewer ?? null, reviewedAt: c.row.reviewedAt }] : [])),
      appointments: r.appointments.map((a) => ({ with: name(a.practitionerId), startsAt: a.startsAt, endsAt: a.endsAt, type: a.mode, status: a.status, reason: a.reason, location: a.location, videoLink: a.videoLink })),
      documents: r.documents.map((d) => ({ name: d.name, kind: d.kind, bodyArea: d.bodyPart, doneOn: d.studyDate, size: d.size, note: d.note, addedBy: name(d.uploadedBy), addedAt: d.createdAt, doctorFeedback: d.reviews.map((v) => ({ by: name(v.authorId), at: v.createdAt, text: v.body, marks: v.marks })) })),
      notesSharedWithYou: r.notes.map((n) => ({ by: name(n.authorId), at: n.createdAt, text: n.body })),
      followUps: r.followUps.map((f) => ({ title: f.title, detail: f.detail, due: f.dueOn, done: f.doneAt, by: name(f.createdBy) })),
      messages: (await Promise.all((await inbox(user)).filter((c) => c.lastAt).map(async (c) => ({ with: c.name, messages: (await allLines(user, c.id)).map((l) => ({ from: l.mine ? user.name : c.name, at: l.at, text: l.body })) })))),
      careTeam: r.care.map((c) => ({ clinician: name(c.practitionerId), area: c.specialty, since: c.startedAt })),
    };
  }
  await audit({ actor: user, action: "account.data_downloaded", subject: ["user", user.id] });
  return new Response(JSON.stringify({ account: { name: user.name, email: user.email, type: user.role, created: user.createdAt, emailConfirmed: user.emailVerifiedAt, twoStepSignIn: Boolean(user.mfaEnabledAt) }, agreements: agreed.map(({ kind, version, givenAt }) => ({ kind, version, givenAt })), registration, health, activity }, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-information.json"', "cache-control": "no-store" } });
}
