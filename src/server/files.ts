import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { and, asc, count, eq, sum } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { documentParts, documents } from "@/db/schema";
import { encKey, open } from "./auth/crypto";

/** One piece is at most this big, because the host refuses larger requests. */
export const PART = 3 * 1024 * 1024;
export const MAX_FILE = 60 * 1024 * 1024;
/** Everything one patient may keep. The built-in demo has far less room, because it lives in memory. */
export const MAX_TOTAL = accountsOpen ? 400 * 1024 * 1024 : 60 * 1024 * 1024;

/** First bytes of each file type we accept. The name alone is never trusted. */
export const TYPES: Record<string, (b: Uint8Array) => boolean> = {
  "application/pdf": (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/webp": (b) => String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  "application/dicom": (b) => String.fromCharCode(...b.slice(128, 132)) === "DICM",
};
/** DICOM files often have no ending at all, so they are recognised by what is inside. */
export const typeOf = (b: Uint8Array) => Object.keys(TYPES).find((t) => TYPES[t](b)) ?? null;

export function sealBytes(b: Buffer) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", encKey(), iv), body = Buffer.concat([c.update(b), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function openBytes(b: Buffer) {
  const d = createDecipheriv("aes-256-gcm", encKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

export async function usedBy(patientId: string) {
  const [r] = await db.select({ n: sum(documents.size) }).from(documents).where(eq(documents.patientId, patientId));
  return Number(r?.n ?? 0);
}
export async function partsOf(id: string) {
  const [r] = await db.select({ n: count(), bytes: sum(documentParts.size) }).from(documentParts).where(eq(documentParts.documentId, id));
  return { n: r.n, bytes: Number(r.bytes ?? 0) };
}
/** The file, opened one piece at a time, so a large scan never sits in memory whole. */
export function readFile(d: { id: string; data: string }): ReadableStream<Uint8Array> {
  if (d.data) { const b = Buffer.from(open(d.data), "base64"); let at = 0; return new ReadableStream({ pull(c) { if (at >= b.length) return c.close(); c.enqueue(new Uint8Array(b.subarray(at, at + 262_144))); at += 262_144; } }); }
  let n = 0;
  return new ReadableStream({ async pull(c) {
    const [p] = await db.select({ data: documentParts.data }).from(documentParts).where(and(eq(documentParts.documentId, d.id), eq(documentParts.n, n++))).orderBy(asc(documentParts.n));
    if (p) c.enqueue(new Uint8Array(openBytes(p.data))); else c.close();
  } });
}
