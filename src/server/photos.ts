import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { photos } from "@/db/schema";
import { open } from "./auth/crypto";

/**
 * Profile photographs as ready-to-show images. They are written into the page rather than served from an address,
 * so nobody can fetch one by guessing. Ask only for people the viewer may already see:
 * themselves, doctors in the directory, their own clinicians, or patients on their own list.
 */
export async function photosOf(ids: string[]) {
  const out = new Map<string, string>(), want = [...new Set(ids)];
  if (!want.length) return out;
  for (const r of await db.select().from(photos).where(inArray(photos.userId, want))) {
    try { out.set(r.userId, `data:image/jpeg;base64,${open(r.data)}`); } catch { /* an unreadable photo falls back to initials */ }
  }
  return out;
}
