import { eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, consents, practitioners } from "@/db/schema";
import { audit } from "@/server/audit";
import { requireUser } from "@/server/auth/current";
export async function GET() {
  const { user } = await requireUser();
  const [agreed, registration, activity] = await Promise.all([db.select().from(consents).where(eq(consents.userId, user.id)), db.select().from(practitioners).where(eq(practitioners.userId, user.id)), db.select({ action: auditLog.action, at: auditLog.createdAt }).from(auditLog).where(eq(auditLog.actorId, user.id))]);
  await audit({ actor: user, action: "account.data_downloaded", subject: ["user", user.id] });
  return new Response(JSON.stringify({ account: { name: user.name, email: user.email, type: user.role, created: user.createdAt, emailConfirmed: user.emailVerifiedAt, twoStepSignIn: Boolean(user.mfaEnabledAt) }, agreements: agreed.map(({ kind, version, givenAt }) => ({ kind, version, givenAt })), registration, activity }, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-information.json"', "cache-control": "no-store" } });
}
