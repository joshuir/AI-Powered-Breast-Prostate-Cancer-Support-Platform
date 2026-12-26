import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

/** True when two people may meet on the platform: both real, or both fictional. */
export async function sameWorld(a: string, b: string) {
  const rows = await db.select({ demo: users.demo }).from(users).where(inArray(users.id, [a, b]));
  return rows.length === 2 && rows[0].demo === rows[1].demo;
}
