import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dataOpen, db } from "@/db";
import { documentParts, documents } from "@/db/schema";
import { DOC_KINDS } from "@/content/records";
import { audit } from "@/server/audit";
import { requireUser } from "@/server/auth/current";
import { announceDocument } from "@/server/care";
import { MAX_FILE, MAX_TOTAL, PART, partsOf, sealBytes, typeOf, usedBy } from "@/server/files";
import { can } from "@/server/permissions";
import { canOpenRecord } from "@/server/records";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
const Start = z.object({
  name: z.string().max(300), size: z.number().int().min(1), kind: z.enum(DOC_KINDS), patientId: z.string().uuid().optional(),
  note: z.string().trim().max(300).default(""), bodyPart: z.string().trim().max(80).default(""),
  studyDate: z.string().regex(/^(|\d{4}-\d{2}-\d{2})$/).refine((d) => !d || Date.parse(d) < Date.now() + 86_400_000).default(""),
});
/** Starts a large upload, or finishes one: { done: id }. The pieces are sent with PUT. */
export async function POST(req: Request) {
  if (!dataOpen) return no("Uploads are not open yet.", 503);
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return no("Not allowed", 403);
  const { user } = await requireUser(), body = await req.json().catch(() => null);
  if (body?.done) {
    const id = z.string().uuid().safeParse(body.done);
    const [d] = id.success ? await db.select().from(documents).where(and(eq(documents.id, id.data), eq(documents.uploadedBy, user.id), eq(documents.ready, false))) : [];
    if (!d) return no("This upload was interrupted. Please start again.", 404);
    const got = await partsOf(d.id);
    if (got.bytes !== d.size) return no("Part of the file did not arrive. Please try again.");
    await db.update(documents).set({ ready: true }).where(eq(documents.id, d.id));
    await announceDocument(user, d);
    revalidatePath("/account/documents"); revalidatePath(`/clinic/patients/${d.patientId}`);
    return NextResponse.json({ ok: true, id: d.id });
  }
  const p = Start.safeParse(body);
  if (!p.success) return no("Check the details of the file, then try again.");
  const patientId = p.data.patientId ?? user.id, mine = user.role === "PATIENT" && patientId === user.id;
  if (!mine && !(can(user.role, "records.write_assigned") && (await canOpenRecord(user, patientId)))) return no("You cannot add documents to this record.", 403);
  if (p.data.size > MAX_FILE) return no("Each file can be up to 60 MB.");
  if ((await usedBy(patientId)) + p.data.size > MAX_TOTAL) return no("There is no room left on this record. Delete files you no longer need.");
  const { name, size, kind, note, bodyPart, studyDate } = p.data;
  const [d] = await db.insert(documents).values({ patientId, uploadedBy: user.id, kind, name: name.replace(/[^\w.() -]/g, "_").slice(-120) || "document", mime: "", size, data: "", note, bodyPart, studyDate: studyDate || null, ready: false }).returning({ id: documents.id });
  return NextResponse.json({ id: d.id, part: PART });
}
export async function PUT(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return no("Not allowed", 403);
  const { user } = await requireUser(), u = new URL(req.url), id = z.string().uuid().safeParse(u.searchParams.get("id")), n = Number(u.searchParams.get("n"));
  if (!id.success || !Number.isInteger(n) || n < 0 || n > 30) return no("Not found", 404);
  const [d] = await db.select().from(documents).where(and(eq(documents.id, id.data), eq(documents.uploadedBy, user.id), eq(documents.ready, false)));
  if (!d) return no("This upload was interrupted. Please start again.", 404);
  const b = Buffer.from(await req.arrayBuffer());
  if (!b.length || b.length > PART) return no("That piece of the file is the wrong size.");
  if (n === 0) {
    const mime = typeOf(b);
    if (!mime) { await db.delete(documents).where(eq(documents.id, d.id)); return no("Upload a PDF, JPEG, PNG, WebP or DICOM file."); }
    await db.update(documents).set({ mime }).where(eq(documents.id, d.id));
  }
  const row = { size: b.length, data: sealBytes(b) };
  await db.insert(documentParts).values({ documentId: d.id, n, ...row }).onConflictDoUpdate({ target: [documentParts.documentId, documentParts.n], set: row });
  if (n === 0) await audit({ actor: user, action: "document.uploading", subject: ["document", d.id], detail: { patient: d.patientId, size: d.size } });
  return NextResponse.json({ ok: true });
}
