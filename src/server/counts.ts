import "server-only";
import { sql as raw } from "drizzle-orm";
import { db } from "@/db";
import { dailyCounts } from "@/db/schema";

export const today = () => new Date().toISOString().slice(0, 10);

/** Adds one to a daily total. Never pass anything that identifies a person. */
export async function count(metric: string, label = "") {
  await db.insert(dailyCounts).values({ day: today(), metric, label, count: 1 })
    .onConflictDoUpdate({ target: [dailyCounts.day, dailyCounts.metric, dailyCounts.label], set: { count: raw`${dailyCounts.count} + 1` } });
}

/** Search words are kept without the person, and only when they look like a topic, not personal details. */
export function safeSearchTerm(q: string): string | null {
  const t = q.toLowerCase().replace(/\s+/g, " ").trim();
  if (t.length < 3 || t.length > 40 || t.split(" ").length > 5) return null;
  if (/[\d@/\\]/.test(t) || /\b(my|i|i'm|im|name|dr|mr|mrs|miss|ms)\b/.test(t)) return null;
  return t;
}
