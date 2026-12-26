import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { careAssignments, practitioners, users } from "@/db/schema";
import { audit } from "./audit";
import { sameWorld } from "./worlds";
import { can, type Role } from "./permissions";

/**
 * Every clinical record read goes through here (Phase 2 onwards).
 * Allowed: the patient, or a clinician whose registration is verified and who has an open assignment.
 * Being an administrator is never enough. Every attempt by staff is written to the activity log.
 */
export async function canOpenRecord(actor: { id: string; name: string; role: Role }, patientId: string) {
  if (actor.role === "PATIENT") return actor.id === patientId;
  let allowed = false;
  if (can(actor.role, "records.view_assigned")) {
    const [row] = await db.select({ v: practitioners.verifiedAt }).from(careAssignments)
      .innerJoin(practitioners, eq(practitioners.userId, careAssignments.practitionerId))
      .innerJoin(users, eq(users.id, careAssignments.patientId))
      .where(and(eq(careAssignments.patientId, patientId), eq(careAssignments.practitionerId, actor.id), isNull(careAssignments.endedAt)));
    // Real and fictional people never mix, even if an assignment were created by mistake.
    allowed = Boolean(row?.v) && (await sameWorld(actor.id, patientId));
  }
  await audit({ actor, action: allowed ? "record.opened" : "record.refused", subject: ["patient", patientId] });
  return allowed;
}
