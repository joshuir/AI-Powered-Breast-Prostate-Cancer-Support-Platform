import "server-only";
import { db } from "@/db";
import { auditLog } from "@/db/schema";

type Entry = {
  actor: { id: string; name: string } | null;
  action: string;
  subject?: [type: string, id: string];
  detail?: Record<string, string | number | boolean | null>;
};
/** Records who did what. Keep symptoms, results and message text out of `detail`. */
export async function audit({ actor, action, subject, detail }: Entry) {
  await db.insert(auditLog).values({
    actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Not signed in", action,
    subjectType: subject?.[0], subjectId: subject?.[1], detail,
  });
}
