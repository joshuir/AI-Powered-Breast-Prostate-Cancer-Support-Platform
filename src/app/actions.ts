"use server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { accountsOpen, db } from "@/db";
import { contactMessages, practitioners, topics } from "@/db/schema";
import * as auth from "@/server/auth/service";
import { clientIp, cookieName, current, requireUser, sessionToken, setSessionCookie } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { audit } from "@/server/audit";
import { runAssessment, type Result as AssessResult } from "@/server/assess";
import { count } from "@/server/counts";
import { isClinician, isStaff, ROLES, type Role } from "@/server/permissions";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; values?: Record<string, string>; codes?: string[] };
const name = z.string().trim().min(2, "Enter your full name").max(120, "Use 120 characters or fewer");
const email = z.string().trim().email("Enter an email like name@example.com").max(200);
const password = z.string().min(12, "Use at least 12 characters").max(200)
  .refine((p) => new Set(p).size >= 5, "Use a less repetitive password")
  .refine((p) => !/^(password|1234|qwerty)/i.test(p), "That password is too easy to guess");
const KEEP = ["name", "email", "topic", "message", "role", "profession", "registrationBody", "registrationNumber"];

function parse<T extends z.ZodRawShape>(shape: T, form: FormData) {
  const raw = Object.fromEntries(form), r = z.object(shape).safeParse(raw);
  const values = Object.fromEntries(KEEP.filter((k) => typeof raw[k] === "string").map((k) => [k, String(raw[k])]));
  if (r.success) return { data: r.data, values };
  const errors: Record<string, string> = {};
  for (const i of r.error.issues) errors[String(i.path[0])] ??= i.message;
  return { state: { errors, values, message: "Please check the marked answers." } as FormState };
}
const home = (role: Role) => (isClinician(role) ? "/clinic" : isStaff(role) ? "/staff" : "/account");

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const p = parse({ name, email, password, terms: z.literal("on", { error: "Tick this box to continue" }), health: z.literal("on", { error: "Tick this box to continue" }) }, form);
  if (!p.data) return p.state;
  const r = await auth.register(p.data, await clientIp());
  return r.ok ? { ok: true } : { message: r.error, values: p.values };
}
export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const p = parse({ email, password: z.string().min(1, "Enter your password").max(200) }, form);
  if (!p.data) return p.state;
  const r = await auth.signIn(p.data, await clientIp(), (await headers()).get("user-agent"));
  if (!r.ok) return { message: r.error, values: p.values };
  await setSessionCookie(r.token, r.maxAge);
  const s = await auth.readSession(r.token);
  redirect(r.needsCode ? "/two-step" : s?.stage === "SET_UP_CODE" ? "/two-step/set-up" : home(s!.user.role));
}
export async function enterCode(_: FormState, form: FormData): Promise<FormState> {
  const s = await current();
  if (!s) redirect("/sign-in");
  if (s.stage === "CODE") {
    const r = await auth.passCode(s.user, s.session.tokenHash, String(form.get("code") ?? ""));
    if (!r.ok) return { errors: { code: r.error } };
  }
  redirect(home(s.user.role));
}
export async function turnOnCode(_: FormState, form: FormData): Promise<FormState> {
  const s = await current();
  if (!s || s.stage === "CODE") redirect("/sign-in");
  const r = await auth.finishMfa(s.user, s.session.tokenHash, String(form.get("code") ?? ""));
  return r.ok ? { ok: true, codes: r.codes } : { errors: { code: r.error } };
}
export async function signOut() {
  const t = await sessionToken();
  if (t) await auth.endSession(t);
  (await cookies()).delete(cookieName());
  redirect("/");
}
export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const p = parse({ email }, form);
  if (!p.data) return p.state;
  const r = await auth.forgotPassword(p.data.email, await clientIp());
  return r.ok ? { ok: true } : { message: r.error, values: p.values };
}
export async function newPassword(_: FormState, form: FormData): Promise<FormState> {
  const p = parse({ password, token: z.string().min(20, "This link is not complete") }, form);
  if (!p.data) return p.state;
  const r = await auth.setPassword(p.data.token, p.data.password);
  return r.ok ? { ok: true } : { message: r.error };
}
export async function confirmEmail(_: FormState, form: FormData): Promise<FormState> {
  const r = await auth.confirmEmail(String(form.get("token") ?? ""));
  return r.ok ? { ok: true } : { message: r.error };
}
export async function firstSetup(_: FormState, form: FormData): Promise<FormState> {
  const p = parse({ token: z.string().min(1, "Enter the setup code"), name, email, password }, form);
  if (!p.data) return p.state;
  const r = await auth.firstSetup(p.data, await clientIp());
  return r.ok ? { ok: true } : { message: r.error, values: p.values };
}
export async function contact(_: FormState, form: FormData): Promise<FormState> {
  if (!accountsOpen) return { message: "Messages are not open on this test version yet." };
  if (form.get("website")) return { ok: true }; // filled in only by bots
  const p = parse({ name, email, topic: z.enum(["Account help", "Website problem", "Working with us", "Privacy request", "Something else"], { error: "Choose a subject" }), message: z.string().trim().min(10, "Write at least 10 characters").max(3000, "Use 3,000 characters or fewer") }, form);
  if (!p.data) return p.state;
  if (!(await allow(`contact:${await clientIp()}`, 5, 60))) return { message: "Too many messages. Please wait an hour and try again.", values: p.values };
  await db.insert(contactMessages).values(p.data);
  await count("contact_messages");
  return { ok: true };
}

/** The symptom check form. The same work as POST /api/assessment, with the same limit. */
export async function checkSymptoms(answers: unknown): Promise<{ result?: AssessResult; error?: string }> {
  if (!(await allow(`assess:${await clientIp()}`, 12, 60))) return { error: "Too many checks in a short time. Please wait an hour. If you are worried, see a health worker." };
  const s = await current(), r = await runAssessment(answers, s?.stage === "READY" ? s.user : null);
  return r.ok ? { result: r.result } : { error: r.error };
}

// Staff
export async function invite(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("staff.manage");
  const p = parse({ name, email, role: z.enum(Object.keys(ROLES) as [Role, ...Role[]], { error: "Choose a role" }) }, form);
  if (!p.data) return p.state;
  const r = await auth.inviteStaff(user, p.data);
  if (!r.ok) return { message: r.error, values: p.values };
  revalidatePath("/staff/people");
  return { ok: true, message: `Invitation sent to ${p.data.email}` };
}
export async function changeStaff(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("staff.manage");
  const id = z.string().uuid().parse(form.get("id")), act = form.get("do");
  const r = act === "role" ? await auth.changeRole(user, id, z.enum(Object.keys(ROLES) as [Role, ...Role[]]).parse(form.get("role")))
    : await auth.setSuspended(user, id, act === "suspend");
  revalidatePath("/staff/people");
  return r.ok ? { ok: true, message: "Saved" } : { message: r.error };
}
export async function saveRegistration(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("records.view_assigned");
  const text = (m: string) => z.string().trim().min(2, m).max(120);
  const p = parse({ profession: text("Enter your profession"), registrationBody: text("Enter the registration body"), registrationNumber: text("Enter your registration number") }, form);
  if (!p.data) return p.state;
  if (user.demo) return { message: "This is a demo account, so its registration cannot be changed.", values: p.values };
  const row = { ...p.data, verifiedAt: null, verifiedBy: null }; // any change must be checked again
  await db.insert(practitioners).values({ userId: user.id, ...row }).onConflictDoUpdate({ target: practitioners.userId, set: row });
  await audit({ actor: user, action: "practitioner.details_saved", subject: ["user", user.id] });
  revalidatePath("/account");
  return { ok: true, message: "Saved. A clinical administrator will check your registration.", values: p.values };
}
export async function verifyPractitioner(form: FormData) {
  const { user } = await requireUser("practitioners.verify");
  const id = z.string().uuid().parse(form.get("id"));
  const hit = id === user.id ? [] : await db.update(practitioners).set({ verifiedAt: new Date(), verifiedBy: user.id }).where(and(eq(practitioners.userId, id), isNull(practitioners.verifiedAt))).returning();
  if (hit.length) await audit({ actor: user, action: "practitioner.verified", subject: ["user", id] });
  revalidatePath("/staff/people");
}
export async function approveTopic(form: FormData) {
  const { user } = await requireUser("content.review");
  const id = z.string().uuid().parse(form.get("id")), approve = form.get("do") === "approve";
  const [t] = await db.update(topics).set(approve ? { review: "APPROVED", reviewedBy: user.id, reviewedAt: new Date() } : { review: "OUTDATED", reviewedBy: null, reviewedAt: null }).where(eq(topics.id, id)).returning();
  if (t) await audit({ actor: user, action: approve ? "content.approved" : "content.marked_outdated", subject: ["topic", id], detail: { version: t.version } });
  revalidatePath("/staff/content");
}
export async function handleMessage(form: FormData) {
  const { user } = await requireUser("messages.handle");
  const id = z.string().uuid().parse(form.get("id"));
  await db.update(contactMessages).set({ handledAt: new Date(), handledBy: user.id }).where(and(eq(contactMessages.id, id), isNull(contactMessages.handledAt)));
  await audit({ actor: user, action: "message.handled", subject: ["message", id] });
  revalidatePath("/staff/messages");
}
