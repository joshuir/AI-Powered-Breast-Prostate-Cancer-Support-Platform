import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { audit } from "@/server/audit";
import { requireUser } from "@/server/auth/current";
import { open } from "@/server/auth/crypto";
import { canOpenRecord } from "@/server/records";

/** Download one document. Only the patient, or a clinician allowed to open the record. Every staff download is logged. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser(), id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [d] = await db.select().from(documents).where(eq(documents.id, id));
  if (!d) return new Response("Not found", { status: 404 });
  const ok = user.role === "PATIENT" ? d.patientId === user.id : await canOpenRecord(user, d.patientId);
  if (!ok) return new Response("Not found", { status: 404 });
  if (user.role !== "PATIENT") await audit({ actor: user, action: "document.downloaded", subject: ["document", id], detail: { patient: d.patientId } });
  const body = Buffer.from(open(d.data), "base64");
  // ?view=1 shows images and PDFs in the page; anything else, and DICOM, always downloads
  const inline = new URL(req.url).searchParams.get("view") === "1" && /^(image\/(png|jpeg|webp)|application\/pdf)$/.test(d.mime);
  return new Response(body, { headers: { "content-type": d.mime, "content-disposition": `${inline ? "inline" : "attachment"}; filename="${d.name.replace(/"/g, "")}"`, "cache-control": "no-store, private", "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'" } });
}
