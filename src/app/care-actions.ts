"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { dataOpen, db } from "@/db";
import { appointments, assessments, availability, careAssignments, clinicalNotes, consents, documentReviews, documents, followUps, notifications, photos, practitioners, profiles, specialties, users } from "@/db/schema";
import { requireUser } from "@/server/auth/current";
import { seal } from "@/server/auth/crypto";
import { audit } from "@/server/audit";
import { canOpenRecord } from "@/server/records";
import { notify } from "@/server/notify";
import { openSlots, slotOpen } from "@/server/booking";
import { planReminders, runDue, savePrefs } from "@/server/reminders";
import { sameWorld } from "@/server/worlds";
import { REMINDER_TIMES } from "@/content/reminders";
import { readSession } from "@/server/auth/service";
import { sessionToken } from "@/server/auth/current";
import { can } from "@/server/permissions";
import { dayTime } from "@/components/ui";
import { CANCERS } from "@/content/cancers";
import type { FormState } from "./actions";
import { HEALTH_CONSENT_VERSION, HealthSchema } from "@/content/records";

const closed: FormState = { message: "This needs the database, which is not connected on this test version yet." };
const uuid = z.string().uuid();
function errors(e: z.ZodError): FormState { const out: Record<string, string> = {}; for (const i of e.issues) out[String(i.path[0])] ??= i.message; return { errors: out, message: "Please check the marked answers." }; }
const when = (d: Date) => dayTime(d);

// ---------- patient profile ----------
export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser();
  if (user.role !== "PATIENT") return { message: "Only patients have a health profile." };
  const p = z.object({
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker").refine((d) => { const t = Date.parse(d); return t < Date.now() && t > Date.parse("1900-01-01"); }, "Enter a real date of birth").or(z.literal("")),
    sex: z.enum(["female", "male", "intersex", "not_said", ""]), phone: z.string().trim().max(30).regex(/^[+\d\s()-]*$/, "Use digits, spaces and + only"), region: z.string().trim().max(80),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const row = { dateOfBirth: p.data.dateOfBirth || null, sex: p.data.sex || null, phone: p.data.phone || null, region: p.data.region || null, updatedAt: new Date() };
  await db.insert(profiles).values({ userId: user.id, ...row }).onConflictDoUpdate({ target: profiles.userId, set: row });
  revalidatePath("/account/profile");
  return { ok: true, message: "Saved" };
}

/** Clinicians currently looking after a patient, for notifications. */
async function careTeam(patientId: string) {
  return (await db.select({ id: careAssignments.practitionerId }).from(careAssignments).where(and(eq(careAssignments.patientId, patientId), isNull(careAssignments.endedAt)))).map((r) => r.id);
}

/** The health profile is sealed. It needs the patient's consent, which they can withdraw (that deletes it). */
export async function saveHealth(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser();
  if (user.role !== "PATIENT") return { message: "Only patients have a health profile." };
  const raw = Object.fromEntries(form);
  const p = HealthSchema.safeParse(raw);
  const values = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)]));
  if (!p.success) return { ...errors(p.error), values };
  const [agreed] = await db.select().from(consents).where(and(eq(consents.userId, user.id), eq(consents.kind, "health_data"), isNull(consents.withdrawnAt)));
  if (!agreed) {
    if (form.get("consent") !== "on") return { message: "Please tick the box to agree before we store your health information.", values };
    await db.insert(consents).values({ userId: user.id, kind: "health_data", version: HEALTH_CONSENT_VERSION });
  }
  const now = new Date();
  await db.insert(profiles).values({ userId: user.id, health: seal(JSON.stringify(p.data)), healthUpdatedAt: now }).onConflictDoUpdate({ target: profiles.userId, set: { health: seal(JSON.stringify(p.data)), healthUpdatedAt: now, updatedAt: now } });
  await audit({ actor: user, action: "health_profile.saved", subject: ["user", user.id] });
  for (const id of await careTeam(user.id)) await notify(id, "A patient updated their health profile", `${user.name} changed their health profile.`, `/clinic/patients/${user.id}`);
  revalidatePath("/account/profile"); revalidatePath("/account");
  return { ok: true, message: "Saved. Your care team can see the changes." };
}
export async function withdrawHealthConsent(form: FormData) {
  if (!dataOpen) return;
  const { user } = await requireUser();
  if (user.role !== "PATIENT" || form.get("confirm") !== "on") return;
  await db.update(consents).set({ withdrawnAt: new Date() }).where(and(eq(consents.userId, user.id), eq(consents.kind, "health_data"), isNull(consents.withdrawnAt)));
  await db.update(profiles).set({ health: null, healthUpdatedAt: new Date() }).where(eq(profiles.userId, user.id));
  await audit({ actor: user, action: "health_profile.consent_withdrawn", subject: ["user", user.id] });
  revalidatePath("/account/profile");
  redirect("/account/profile?withdrawn=1");
}

// ---------- documents ----------
import { DOC_KINDS as KINDS } from "@/content/records";
const TYPES: Record<string, (b: Uint8Array) => boolean> = {
  "application/pdf": (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/webp": (b) => String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  "application/dicom": (b) => String.fromCharCode(...b.slice(128, 132)) === "DICM",
};
export async function uploadDocument(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser();
  const patientId = String(form.get("patientId") || user.id);
  const mine = user.role === "PATIENT" && patientId === user.id;
  if (!mine && !(can(user.role, "records.write_assigned") && (await canOpenRecord(user, patientId)))) return { message: "You cannot add documents to this record." };
  const f = form.get("file");
  const kind = z.enum(KINDS).safeParse(form.get("kind"));
  const values = { kind: String(form.get("kind") ?? ""), note: String(form.get("note") ?? "") };
  if (!kind.success) return { errors: { kind: "Choose what kind of document this is" }, values };
  if (!(f instanceof File) || f.size === 0) return { errors: { file: "Choose a file" }, values };
  if (f.size > 4 * 1024 * 1024) return { errors: { file: "The file must be 4 MB or smaller" }, values };
  const bytes = new Uint8Array(await f.arrayBuffer());
  const mime = f.name.toLowerCase().endsWith(".dcm") ? "application/dicom" : f.type;
  if (!TYPES[mime]?.(bytes)) return { errors: { file: "Upload a PDF, JPEG, PNG, WebP or DICOM (.dcm) file" }, values };
  const name = f.name.replace(/[^\w.() -]/g, "_").slice(-120) || "document";
  const note = String(form.get("note") ?? "").trim().slice(0, 300), bodyPart = String(form.get("bodyPart") ?? "").trim().slice(0, 80);
  const study = String(form.get("studyDate") ?? "");
  if (study && (!/^\d{4}-\d{2}-\d{2}$/.test(study) || Date.parse(study) > Date.now() + 86_400_000)) return { errors: { studyDate: "Choose the date of the scan or test, not a future date" }, values };
  const [d] = await db.insert(documents).values({ patientId, uploadedBy: user.id, kind: kind.data, name, mime, size: f.size, data: seal(Buffer.from(bytes).toString("base64")), note, bodyPart, studyDate: study || null }).returning({ id: documents.id });
  await audit({ actor: user, action: "document.uploaded", subject: ["document", d.id], detail: { patient: patientId, size: f.size } });
  if (!mine) await notify(patientId, "A document was added to your record", "Your care team added a document to your record.", "/account/documents");
  else for (const id of await careTeam(patientId)) await notify(id, "A patient shared a document", `${user.name} added a ${kind.data.toLowerCase()} to their record.`, `/clinic/patients/${patientId}#documents`);
  revalidatePath(mine ? "/account/documents" : `/clinic/patients/${patientId}`);
  return { ok: true, message: `Uploaded ${name}` };
}
/** A clinician's feedback on a document, with optional numbered marks on an image. */
export async function reviewDocument(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser("records.write_assigned");
  const id = uuid.safeParse(form.get("documentId"));
  if (!id.success) return { message: "Document not found." };
  const [doc] = await db.select({ patientId: documents.patientId, kind: documents.kind }).from(documents).where(eq(documents.id, id.data));
  if (!doc || !(await canOpenRecord(user, doc.patientId))) return { message: "Document not found." };
  const body = String(form.get("body") ?? "").trim();
  if (body.length < 2) return { errors: { body: "Write your feedback for the patient" } };
  if (body.length > 3000) return { errors: { body: "Please keep this under 3,000 characters" }, values: { body } };
  const marks = z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), label: z.string().trim().max(200) })).max(20).safeParse(JSON.parse(String(form.get("marks") || "[]")));
  if (!marks.success) return { message: "The marks on the image could not be saved. Please try again.", values: { body } };
  await db.insert(documentReviews).values({ documentId: id.data, authorId: user.id, body: seal(body), marks: marks.data.length ? seal(JSON.stringify(marks.data)) : null });
  await audit({ actor: user, action: "document.reviewed", subject: ["document", id.data], detail: { patient: doc.patientId, marks: marks.data.length } });
  await notify(doc.patientId, "A doctor reviewed your document", `${user.name} left feedback on your ${doc.kind.toLowerCase()}.`, `/account/documents/${id.data}/view`);
  revalidatePath(`/clinic/patients/${doc.patientId}`); revalidatePath(`/clinic/documents/${id.data}`);
  return { ok: true, message: "Feedback saved. The patient has been told." };
}

export async function deleteDocument(form: FormData) {
  const { user } = await requireUser();
  const id = uuid.parse(form.get("id"));
  const hit = await db.delete(documents).where(and(eq(documents.id, id), eq(documents.uploadedBy, user.id))).returning({ id: documents.id, patientId: documents.patientId });
  if (hit.length) await audit({ actor: user, action: "document.deleted", subject: ["document", id], detail: { patient: hit[0].patientId } });
  revalidatePath("/account/documents"); revalidatePath(`/clinic/patients/${hit[0]?.patientId}`);
}

// ---------- appointments ----------
const Book = z.object({ practitionerId: uuid, start: z.string().datetime(), mode: z.enum(["VIRTUAL", "IN_PERSON"], { error: "Choose online or in person" }), reason: z.string().trim().max(500).default(""), share: z.string().optional(), replaces: uuid.optional().or(z.literal("")) });
export async function bookAppointment(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser();
  if (user.role !== "PATIENT") return { message: "Only patient accounts can book appointments." };
  const p = Book.safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const { practitionerId, mode, reason, share, replaces } = p.data, start = new Date(p.data.start);
  if (!(await sameWorld(user.id, practitionerId))) return { message: "This specialist cannot be booked from this account." };
  const slot = await slotOpen(practitionerId, start, mode);
  if (!slot) return { message: "That time is no longer available. Please choose another." };
  const [doc] = await db.select({ location: practitioners.location, cancers: practitioners.cancers }).from(practitioners).where(eq(practitioners.userId, practitionerId));
  let id: string;
  try {
    id = await db.transaction(async (tx) => {
      if (replaces) {
        const old = await tx.update(appointments).set({ status: "CANCELLED", cancelledBy: user.id, cancelReason: "Rescheduled" }).where(and(eq(appointments.id, replaces), eq(appointments.patientId, user.id), eq(appointments.status, "CONFIRMED"))).returning();
        if (!old.length) throw new Error("gone");
      }
      const [a] = await tx.insert(appointments).values({ patientId: user.id, practitionerId, startsAt: start, endsAt: new Date(slot.end), mode, reason: reason ? seal(reason) : "", location: mode === "IN_PERSON" ? doc?.location ?? "" : "" }).returning({ id: appointments.id });
      if (share) {
        const [open] = await tx.select().from(careAssignments).where(and(eq(careAssignments.patientId, user.id), eq(careAssignments.practitionerId, practitionerId), isNull(careAssignments.endedAt)));
        if (!open) {
          const slug = doc?.cancers?.find((c) => ["breast-cancer", "prostate-cancer"].includes(c)) ?? "general";
          const [sp] = await tx.select({ id: specialties.id }).from(specialties).where(eq(specialties.slug, slug));
          if (sp) await tx.insert(careAssignments).values({ patientId: user.id, practitionerId, specialtyId: sp.id, assignedBy: user.id });
        }
      }
      return a.id;
    });
  } catch (e) {
    if ((e as Error).message === "gone") return { message: "The appointment you were changing is no longer active." };
    return { message: "That time was just taken. Please choose another." }; // the database refuses double bookings
  }
  await audit({ actor: user, action: replaces ? "appointment.rescheduled" : "appointment.booked", subject: ["appointment", id], detail: { practitioner: practitionerId, shared: Boolean(share) } });
  const t = when(start), how = mode === "VIRTUAL" ? "online" : "in person";
  if (replaces) await planReminders(replaces); // clears the old ones
  await planReminders(id);
  await notify(user.id, replaces ? "Appointment moved" : "Appointment confirmed", `Your ${how} appointment is booked for ${t} (Accra time).`, "/account/appointments");
  await notify(practitionerId, replaces ? "A patient moved an appointment" : "New appointment booked", `A patient booked an ${how} appointment for ${t} (Accra time).`, `/clinic/appointments#a-${id}`);
  redirect(`/account/appointments?booked=${id}`);
}
export async function cancelAppointment(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser();
  const id = uuid.parse(form.get("id")), why = String(form.get("why") ?? "").trim().slice(0, 200);
  const [a] = await db.update(appointments).set({ status: "CANCELLED", cancelledBy: user.id, cancelReason: why || null })
    .where(and(eq(appointments.id, id), eq(appointments.status, "CONFIRMED"), user.role === "PATIENT" ? eq(appointments.patientId, user.id) : eq(appointments.practitionerId, user.id))).returning();
  if (!a) return { message: "This appointment cannot be cancelled." };
  await planReminders(id);
  await audit({ actor: user, action: "appointment.cancelled", subject: ["appointment", id] });
  const other = user.role === "PATIENT" ? a.practitionerId : a.patientId;
  await notify(other, "Appointment cancelled", `The appointment on ${when(a.startsAt)} (Accra time) was cancelled${user.role === "PATIENT" ? " by the patient" : " by the clinician. Please book another time"}.`, user.role === "PATIENT" ? "/clinic/appointments" : "/account/appointments");
  revalidatePath("/account/appointments"); revalidatePath("/clinic", "layout");
  return { ok: true, message: "Cancelled" };
}
export async function updateAppointment(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("records.view_assigned");
  const p = z.object({ id: uuid, status: z.enum(["CONFIRMED", "COMPLETED", "MISSED"]), videoLink: z.string().trim().max(300).refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), "Use a full https:// link").default(""), location: z.string().trim().max(200).default("") }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const [a] = await db.update(appointments).set({ status: p.data.status, videoLink: p.data.videoLink, location: p.data.location }).where(and(eq(appointments.id, p.data.id), eq(appointments.practitionerId, user.id), ne(appointments.status, "CANCELLED"))).returning();
  if (!a) return { message: "This appointment cannot be changed." };
  await audit({ actor: user, action: "appointment.updated", subject: ["appointment", a.id], detail: { status: a.status } });
  if (p.data.videoLink && a.status === "CONFIRMED") await notify(a.patientId, "Video link added", `The link for your online appointment on ${when(a.startsAt)} is ready.`, "/account/appointments", { email: true });
  await planReminders(a.id);
  revalidatePath("/clinic", "layout");
  return { ok: true, message: "Saved" };
}
/** The doctor moves a booking to another of their open times. The patient is told straight away. */
export async function moveAppointment(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("records.view_assigned");
  const p = z.object({ id: uuid, start: z.string().datetime("Choose a new time") }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const mine = and(eq(appointments.id, p.data.id), eq(appointments.practitionerId, user.id), eq(appointments.status, "CONFIRMED"));
  const [a] = await db.select().from(appointments).where(mine);
  if (!a) return { message: "This appointment cannot be moved." };
  const slot = (await openSlots(user.id)).find((s) => s.start === p.data.start && s.modes.includes(a.mode));
  if (!slot) return { message: "That time is no longer open. Please choose another." };
  try { if (!(await db.update(appointments).set({ startsAt: new Date(slot.start), endsAt: new Date(slot.end) }).where(mine).returning()).length) return { message: "This appointment cannot be moved." }; }
  catch { return { message: "That time clashes with another booking. Please choose another." }; }
  await planReminders(a.id);
  await audit({ actor: user, action: "appointment.rescheduled", subject: ["appointment", a.id] });
  await notify(a.patientId, "Your doctor moved your appointment", `Your appointment on ${when(a.startsAt)} is now on ${when(new Date(slot.start))} (Accra time). If that does not suit you, you can change or cancel it.`, "/account/appointments");
  revalidatePath("/clinic", "layout"); revalidatePath("/account/appointments");
  return { ok: true, message: "Moved. The patient has been told." };
}

// ---------- profile photograph ----------
/** The browser crops the photo to a small square JPEG first, which also removes any location stored in it. */
export async function savePhoto(form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser(), f = form.get("photo");
  if (!(f instanceof File) || !f.size) return { message: "Choose a photo first." };
  if (f.size > 300 * 1024) return { message: "That photo is too large." };
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (!TYPES["image/jpeg"](bytes)) return { message: "Choose a photo in JPEG, PNG or WebP format." };
  const row = { data: seal(Buffer.from(bytes).toString("base64")), updatedAt: new Date() };
  await db.insert(photos).values({ userId: user.id, ...row }).onConflictDoUpdate({ target: photos.userId, set: row });
  revalidatePath("/", "layout");
  return { ok: true, message: "Photo saved" };
}
export async function removePhoto(): Promise<FormState> {
  const { user } = await requireUser();
  await db.delete(photos).where(eq(photos.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true, message: "Photo removed" };
}

// ---------- notifications and reminders ----------
export async function saveReminders(_: FormState, form: FormData): Promise<FormState> {
  if (!dataOpen) return closed;
  const { user } = await requireUser();
  const minutes = REMINDER_TIMES.map(([m]) => m).filter((m) => form.get(`m-${m}`) === "on"), inApp = form.get("inApp") === "on", email = form.get("email") === "on";
  if (minutes.length && !inApp && !email) return { message: "Choose at least one way to be reminded, or untick every time to turn reminders off." };
  await savePrefs(user.id, { minutes, inApp, email });
  revalidatePath("/account", "layout");
  return { ok: true, message: minutes.length ? "Saved. Your upcoming appointments use these reminders." : "Saved. Appointment reminders are off." };
}
/** Asked every minute by an open page. It does not count as activity, so it never keeps someone signed in. */
export async function checkReminders(since: string): Promise<{ unread: number; fresh: { id: string; title: string; body: string; url: string | null }[] } | null> {
  const s = dataOpen ? await readSession(await sessionToken(), { touch: false }) : null, from = new Date(since);
  if (s?.stage !== "READY" || isNaN(+from)) return null;
  await runDue(s.user.id);
  const waiting = await db.select().from(notifications).where(and(eq(notifications.userId, s.user.id), isNull(notifications.readAt))).orderBy(desc(notifications.createdAt)).limit(100);
  return { unread: waiting.length, fresh: waiting.filter((n) => n.createdAt > from).slice(0, 3).map(({ id, title, body, url }) => ({ id, title, body, url })) };
}
export async function readAll() {
  const { user } = await requireUser();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/account/notifications"); revalidatePath("/account", "layout"); revalidatePath("/clinic", "layout");
}

// ---------- clinician record work ----------
async function clinician(patientId: string) {
  const s = await requireUser("records.write_assigned");
  if (!(await canOpenRecord(s.user, patientId))) redirect("/clinic");
  return s.user;
}
export async function addNote(_: FormState, form: FormData): Promise<FormState> {
  const patientId = uuid.parse(form.get("patientId")), user = await clinician(patientId);
  const body = String(form.get("body") ?? "").trim();
  if (body.length < 3) return { errors: { body: "Write the note" } };
  if (body.length > 5000) return { errors: { body: "Use 5,000 characters or fewer" } };
  const shared = form.get("shared") === "on";
  const [n] = await db.insert(clinicalNotes).values({ patientId, authorId: user.id, shared, body: seal(body) }).returning({ id: clinicalNotes.id });
  await audit({ actor: user, action: "note.added", subject: ["note", n.id], detail: { patient: patientId, shared } });
  if (shared) await notify(patientId, "Your doctor added a note", "There is a new note from your care team.", "/account");
  revalidatePath(`/clinic/patients/${patientId}`);
  return { ok: true, message: "Note saved" };
}
export async function addFollowUp(_: FormState, form: FormData): Promise<FormState> {
  const patientId = uuid.parse(form.get("patientId")), user = await clinician(patientId);
  const p = z.object({ title: z.string().trim().min(3, "Write what needs to happen").max(120), detail: z.string().trim().max(500).default(""), dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date") }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const [f] = await db.insert(followUps).values({ patientId, createdBy: user.id, ...p.data }).returning({ id: followUps.id });
  await audit({ actor: user, action: "follow_up.added", subject: ["follow_up", f.id], detail: { patient: patientId } });
  await notify(patientId, "New follow-up from your care team", `Your care team added a follow-up due on ${p.data.dueOn}.`, "/account");
  revalidatePath(`/clinic/patients/${patientId}`);
  return { ok: true, message: "Follow-up added" };
}
export async function finishFollowUp(form: FormData) {
  const { user } = await requireUser();
  const id = uuid.parse(form.get("id"));
  const [f] = await db.select().from(followUps).where(eq(followUps.id, id));
  if (!f) return;
  const ok = user.role === "PATIENT" ? f.patientId === user.id : can(user.role, "records.write_assigned") && (await canOpenRecord(user, f.patientId));
  if (!ok) return;
  await db.update(followUps).set({ doneAt: new Date() }).where(eq(followUps.id, id));
  await audit({ actor: user, action: "follow_up.done", subject: ["follow_up", id] });
  revalidatePath("/account"); revalidatePath(`/clinic/patients/${f.patientId}`);
}
export async function reviewAssessment(_: FormState, form: FormData): Promise<FormState> {
  const id = uuid.parse(form.get("id"));
  const [row] = await db.select({ patientId: assessments.patientId }).from(assessments).where(eq(assessments.id, id));
  if (!row) return { message: "Not found" };
  const user = await clinician(row.patientId);
  const note = String(form.get("note") ?? "").trim();
  if (note.length < 3) return { errors: { note: "Write your review for the patient" } };
  if (note.length > 3000) return { errors: { note: "Use 3,000 characters or fewer" } };
  await db.update(assessments).set({ reviewedBy: user.id, reviewedAt: new Date(), reviewNote: seal(note) }).where(eq(assessments.id, id));
  await audit({ actor: user, action: "assessment.reviewed", subject: ["assessment", id] });
  await notify(row.patientId, "A doctor reviewed your symptom check", "Your doctor has added a review to your symptom check.", `/account/assessments/${id}`);
  revalidatePath(`/clinic/patients/${row.patientId}`); revalidatePath(`/clinic/assessments/${id}`);
  return { ok: true, message: "Review saved and the patient was told" };
}

// ---------- clinician schedule and public profile ----------
export async function saveHours(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("records.view_assigned");
  const rows: (typeof availability.$inferInsert)[] = [];
  const toMin = (t: string) => { const m = /^(\d{2}):(\d{2})$/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
  for (let d = 0; d < 7; d++) {
    if (form.get(`on-${d}`) !== "on") continue;
    const start = toMin(String(form.get(`start-${d}`))), end = toMin(String(form.get(`end-${d}`))), slot = Number(form.get(`slot-${d}`)), mode = String(form.get(`mode-${d}`));
    if (!(start >= 0 && end > start && end <= 1440)) return { message: `Check the hours for ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]}: the end must be after the start.` };
    if (![15, 20, 30, 45, 60].includes(slot) || !["BOTH", "VIRTUAL", "IN_PERSON"].includes(mode)) return { message: "Choose a slot length and type" };
    rows.push({ practitionerId: user.id, weekday: d, startMin: start, endMin: end, slotMin: slot, mode });
  }
  await db.transaction(async (tx) => { await tx.delete(availability).where(eq(availability.practitionerId, user.id)); if (rows.length) await tx.insert(availability).values(rows); });
  await audit({ actor: user, action: "availability.saved", subject: ["user", user.id], detail: { days: rows.length } });
  revalidatePath("/clinic", "layout");
  return { ok: true, message: rows.length ? "Opening hours saved. Existing bookings are kept." : "All opening hours removed. Existing bookings are kept." };
}
export async function saveDoctorProfile(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("records.view_assigned");
  const [reg] = await db.select().from(practitioners).where(eq(practitioners.userId, user.id));
  if (!reg) return { message: "Add your professional registration on My account first." };
  const slugs = new Set(CANCERS.map((c) => c.slug));
  const p = z.object({ title: z.enum(["Dr", "Prof", "Mr", "Mrs", "Ms", "Nurse", ""]), bio: z.string().trim().max(800), location: z.string().trim().max(160), languages: z.string().trim().max(120),
    qualifications: z.string().trim().max(200), experienceYears: z.string().regex(/^(|\d{1,2})$/, "Years, as a number"), affiliations: z.string().trim().max(400), certifications: z.string().trim().max(800).default("") }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const cancers = form.getAll("cancers").map(String).filter((c) => slugs.has(c)).slice(0, 12);
  const languages = p.data.languages.split(",").map((l) => l.trim()).filter(Boolean).slice(0, 8);
  const virtual = form.get("virtual") === "on", inPerson = form.get("inPerson") === "on";
  if (!virtual && !inPerson) return { message: "Offer online appointments, in-person appointments, or both." };
  const publish = form.get("published") === "on";
  if (publish && !reg.verifiedAt) return { message: "Your profile can be published after a clinical administrator confirms your registration." };
  if (publish && (!p.data.bio || !cancers.length)) return { message: "Add a short biography and at least one area of expertise before publishing." };
  const affiliations = p.data.affiliations.split(/\n|;/).map((l) => l.trim()).filter(Boolean).slice(0, 6);
  const certifications = p.data.certifications.split(/\n/).map((l) => l.trim().slice(0, 160)).filter(Boolean).slice(0, 10);
  await db.update(practitioners).set({ certifications, qualifications: p.data.qualifications, experienceYears: p.data.experienceYears ? Number(p.data.experienceYears) : null, affiliations, title: p.data.title || "Dr", bio: p.data.bio, location: p.data.location, languages: languages.length ? languages : ["English"], cancers, offersVirtual: virtual, offersInPerson: inPerson, published: publish }).where(eq(practitioners.userId, user.id));
  await audit({ actor: user, action: "practitioner.profile_saved", subject: ["user", user.id], detail: { published: publish } });
  revalidatePath("/clinic", "layout"); revalidatePath("/specialists");
  return { ok: true, message: publish ? "Saved and shown in the specialist directory" : "Saved. Your profile is hidden from patients." };
}

// ---------- coordinators ----------
export async function assignCare(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("care.assign");
  const p = z.object({ patientId: uuid, practitionerId: z.string().uuid("Choose a clinician"), specialtyId: z.string().uuid("Choose an area") }).safeParse(Object.fromEntries(form));
  if (!p.success) return errors(p.error);
  const [[pt], [doc]] = await Promise.all([db.select().from(users).where(and(eq(users.id, p.data.patientId), eq(users.role, "PATIENT"))), db.select().from(practitioners).where(eq(practitioners.userId, p.data.practitionerId))]);
  if (!pt || !doc?.verifiedAt || !(await sameWorld(pt.id, doc.userId))) return { message: "Choose a patient and a clinician whose registration is confirmed." };
  const [open] = await db.select().from(careAssignments).where(and(eq(careAssignments.patientId, pt.id), eq(careAssignments.practitionerId, doc.userId), isNull(careAssignments.endedAt)));
  if (open) return { message: "This clinician is already assigned to this patient." };
  const [c] = await db.insert(careAssignments).values({ ...p.data, assignedBy: user.id }).returning({ id: careAssignments.id });
  await audit({ actor: user, action: "care.assigned", subject: ["assignment", c.id], detail: { patient: pt.id, practitioner: doc.userId } });
  await notify(pt.id, "A clinician was assigned to your care", "A clinician can now see your record and help with your care.", "/account");
  await notify(doc.userId, "New patient assigned", "A patient was assigned to you.", `/clinic/patients/${pt.id}`);
  revalidatePath("/staff/patients");
  return { ok: true, message: "Assigned" };
}
export async function endCare(form: FormData) {
  const { user } = await requireUser();
  const id = uuid.parse(form.get("id"));
  const [c] = await db.select().from(careAssignments).where(eq(careAssignments.id, id));
  if (!c || c.endedAt) return;
  const ok = (user.role === "PATIENT" && c.patientId === user.id) || can(user.role, "care.assign");
  if (!ok) return;
  await db.update(careAssignments).set({ endedAt: new Date() }).where(eq(careAssignments.id, id));
  await audit({ actor: user, action: "care.ended", subject: ["assignment", id] });
  await notify(c.practitionerId, "A patient's care assignment ended", "You no longer have access to one patient's record.", "/clinic", { email: false });
  revalidatePath("/account"); revalidatePath("/staff/patients");
}
