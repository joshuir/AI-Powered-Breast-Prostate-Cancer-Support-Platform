import "server-only";
import { and, eq, gt, isNull, ne, sql as raw } from "drizzle-orm";
import { existsSync, readFileSync } from "node:fs";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { accountsOpen, dataOpen, db, demoOn } from "@/db";
import { demoReady, resetDemo } from "@/server/demo";
import { authTokens, consents, recoveryCodes, sessions, users } from "@/db/schema";
import { audit } from "@/server/audit";
import { count } from "@/server/counts";
import { mailReady, sendMail } from "@/server/mail";
import { can, isClinician, isStaff, manageableRoles, type Role } from "@/server/permissions";
import { indexPerson } from "@/server/search";
import { BRAND } from "@/content/brand";
import { checkPassword, hashPassword, matchTotp, newToken, newTotpSecret, open, seal, sha256 } from "./crypto";
import { allow, clearLimit } from "./rate";

export type User = typeof users.$inferSelect;
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const no = (error: string) => ({ ok: false as const, error });

const HOURS = 3_600_000;
export const IDLE_MIN = { staff: 20, patient: 60 };
const MAX_HOURS = { staff: 10, patient: 72 };
const url = (p: string) => `${process.env.APP_URL}${p}`;
const CLOSED = "Accounts are not open on this test version yet.";
const NO_MAIL = "This needs email sending, which is not connected yet.";
const clean = (email: string) => email.trim().toLowerCase();
export const CONSENT_VERSION = "2026-12-24";

async function issue(userId: string, kind: "VERIFY_EMAIL" | "RESET_PASSWORD" | "INVITE", hours: number) {
  await db.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.userId, userId), eq(authTokens.kind, kind), isNull(authTokens.usedAt)));
  const token = newToken();
  await db.insert(authTokens).values({ tokenHash: sha256(token), userId, kind, expiresAt: new Date(Date.now() + hours * HOURS) });
  return token;
}
/** Marks the token used in the same statement that reads it, so it can only work once. */
async function redeem(token: string, kinds: ("VERIFY_EMAIL" | "RESET_PASSWORD" | "INVITE")[]) {
  const [t] = await db.update(authTokens).set({ usedAt: new Date() })
    .where(and(eq(authTokens.tokenHash, sha256(token)), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date()), raw`${authTokens.kind}::text in (${raw.join(kinds.map((k) => raw`${k}`), raw`, `)})`))
    .returning();
  if (!t) return null;
  const [u] = await db.select().from(users).where(eq(users.id, t.userId));
  return u && u.status !== "SUSPENDED" ? { user: u, kind: t.kind } : null;
}

export async function register(input: { name: string; email: string; password: string }, ip: string): Promise<Result> {
  if (!accountsOpen) return no(CLOSED);
  if (!mailReady()) return no(NO_MAIL);
  if (!(await allow(`register:${ip}`, 8, 60))) return no("Too many attempts. Please wait an hour and try again.");
  const email = clean(input.email);
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  const passwordHash = await hashPassword(input.password);
  if (existing?.demo) return { ok: true };
  if (existing) {
    // Same reply as a new account, so nobody can test which emails are registered here.
    await sendMail({ to: email, subject: `You already have a ${BRAND.name} account`, text: `Someone tried to create an account with this email address. You already have one.\n\nSign in: ${url("/sign-in")}\nForgotten your password? ${url("/forgot-password")}` });
    return { ok: true };
  }
  const [u] = await db.insert(users).values({ email, name: input.name.trim(), passwordHash, role: "PATIENT" }).returning();
  await db.insert(consents).values(["terms", "health_data"].map((kind) => ({ userId: u.id, kind, version: CONSENT_VERSION })));
  await audit({ actor: u, action: "account.created", subject: ["user", u.id] });
  await count("registrations");
  await indexPerson(u);
  const token = await issue(u.id, "VERIFY_EMAIL", 48);
  await sendMail({ to: email, subject: `Confirm your email for ${BRAND.name}`, text: `Hello ${u.name},\n\nPlease confirm your email address to start using your account:\n${url(`/confirm?token=${token}`)}\n\nThis link works once, for 48 hours. If you did not create an account, ignore this email.` });
  return { ok: true };
}

export async function confirmEmail(token: string): Promise<Result> {
  const r = await redeem(token, ["VERIFY_EMAIL"]);
  if (!r) return no("This link has expired or has already been used.");
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, r.user.id));
  await audit({ actor: r.user, action: "account.email_confirmed", subject: ["user", r.user.id] });
  return { ok: true };
}

/**
 * Without a real database, each server has its own copy of the demo in memory, so a session row in one would be
 * unknown to the next. Demo sign-ins there use a signed pass instead. The signing key is made at build time.
 */
let passKey: Buffer | undefined;
const key = () => (passKey ??= existsSync("preview-db.key") ? readFileSync("preview-db.key") : randomBytes(32));
const signPass = (body: string) => createHmac("sha256", key()).update(body).digest("base64url");
const PASS_HOURS = 4;
function readPass(token: string) {
  const [tag, userId, exp, sig] = token.split(".");
  if (tag !== "demo" || !sig || Number(exp) < Date.now()) return null;
  const good = Buffer.from(signPass(`${tag}.${userId}.${exp}`)), got = Buffer.from(sig);
  return good.length === got.length && timingSafeEqual(good, got) ? { userId, expiresAt: new Date(Number(exp)) } : null;
}

export async function startSession(user: User, mfaPassed: boolean, userAgent: string | null) {
  if (!accountsOpen) {
    const body = `demo.${user.id}.${Date.now() + PASS_HOURS * HOURS}`;
    return { token: `${body}.${signPass(body)}`, maxAge: PASS_HOURS * 3600 };
  }
  const token = newToken();
  const hours = MAX_HOURS[isStaff(user.role) ? "staff" : "patient"];
  await db.insert(sessions).values({ tokenHash: sha256(token), userId: user.id, mfaPassed, userAgent: userAgent?.slice(0, 200), expiresAt: new Date(Date.now() + hours * HOURS) });
  return { token, maxAge: hours * 3600 };
}

export async function signIn(input: { email: string; password: string }, ip: string, userAgent: string | null): Promise<Result<{ token: string; maxAge: number; needsCode: boolean }>> {
  if (!dataOpen) return no(CLOSED);
  await demoReady();
  const email = clean(input.email), slow = "Too many attempts. Please wait 15 minutes and try again.";
  if (!(await allow(`signin-ip:${ip}`, 40, 15)) || !(await allow(`signin:${email}`, 8, 15))) return no(slow);
  const [u] = await db.select().from(users).where(eq(users.email, email));
  const right = await checkPassword(input.password, u?.passwordHash);
  if (!u || !right || u.status !== "ACTIVE" || (u.demo && !demoOn)) {
    await audit({ actor: null, action: "signin.failed", subject: u ? ["user", u.id] : undefined });
    return no("That email and password do not match an active account.");
  }
  if (!u.emailVerifiedAt) {
    if (!mailReady()) return no(NO_MAIL);
    const token = await issue(u.id, "VERIFY_EMAIL", 48);
    await sendMail({ to: email, subject: `Confirm your email for ${BRAND.name}`, text: `Confirm your email address:\n${url(`/confirm?token=${token}`)}\n\nThis link works once, for 48 hours.` });
    return no("Please confirm your email first. We have sent you a new link.");
  }
  await clearLimit(`signin:${email}`);
  // Fresh sample dates for the first demo sign-in of the day
  if (u.demo && accountsOpen && (await allow("demo-reset", 1, 20 * 60))) await resetDemo();
  const needsCode = Boolean(u.mfaEnabledAt);
  const s = await startSession(u, false, userAgent);
  if (!needsCode) { await audit({ actor: u, action: "signin.success", subject: ["user", u.id] }); await count("sign_ins", isStaff(u.role) ? "staff" : "patients"); }
  return { ok: true, ...s, needsCode };
}

/** `touch: false` reads the session without counting it as activity, so background checks never keep someone signed in. */
export async function readSession(token: string | undefined, { touch = true } = {}) {
  if (!token) return null;
  if (!accountsOpen) {
    const pass = demoOn ? readPass(token) : null;
    if (!pass) return null;
    await demoReady();
    const [u] = await db.select().from(users).where(and(eq(users.id, pass.userId), eq(users.demo, true)));
    if (!u) return null;
    const session: typeof sessions.$inferSelect = { tokenHash: "", userId: u.id, mfaPassed: true, userAgent: null, createdAt: new Date(), lastSeenAt: new Date(), expiresAt: pass.expiresAt };
    return { user: u, session, stage: "READY" as "CODE" | "SET_UP_CODE" | "READY" };
  }
  const [row] = await db.select().from(sessions).innerJoin(users, eq(sessions.userId, users.id)).where(eq(sessions.tokenHash, sha256(token)));
  if (!row) return null;
  const { sessions: s, users: u } = row, now = Date.now();
  const idle = IDLE_MIN[isStaff(u.role) ? "staff" : "patient"] * 60_000;
  if (u.status !== "ACTIVE" || (u.demo && (!demoOn || (isStaff(u.role) && !isClinician(u.role)))) || +s.expiresAt < now || +s.lastSeenAt + idle < now) {
    await db.delete(sessions).where(eq(sessions.tokenHash, s.tokenHash));
    return null;
  }
  if (touch && now - +s.lastSeenAt > 60_000) await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.tokenHash, s.tokenHash));
  const stage = u.demo ? "READY" : u.mfaEnabledAt && !s.mfaPassed ? "CODE" : isStaff(u.role) && !u.mfaEnabledAt ? "SET_UP_CODE" : "READY";
  return { user: u, session: s, stage: stage as "CODE" | "SET_UP_CODE" | "READY" };
}
export const endSession = (token: string) => db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));

export async function passCode(user: User, sessionHash: string, codeRaw: string): Promise<Result> {
  if (!(await allow(`code:${user.id}`, 6, 15))) return no("Too many attempts. Please wait 15 minutes and try again.");
  const code = codeRaw.replace(/[\s-]/g, "").toUpperCase();
  let passed = false;
  const step = matchTotp(open(user.mfaSecret!), code, user.mfaLastStep);
  if (step !== null) {
    const hit = await db.update(users).set({ mfaLastStep: step }).where(and(eq(users.id, user.id), raw`coalesce(${users.mfaLastStep}, 0) < ${step}`)).returning({ id: users.id });
    passed = hit.length === 1;
  } else if (code.length === 10) {
    const hit = await db.update(recoveryCodes).set({ usedAt: new Date() }).where(and(eq(recoveryCodes.userId, user.id), eq(recoveryCodes.codeHash, sha256(code)), isNull(recoveryCodes.usedAt))).returning({ id: recoveryCodes.id });
    passed = hit.length === 1;
    if (passed) await audit({ actor: user, action: "signin.recovery_code_used", subject: ["user", user.id] });
  }
  if (!passed) { await audit({ actor: user, action: "signin.code_failed", subject: ["user", user.id] }); return no("That code is not right. Check the latest code in your app."); }
  await clearLimit(`code:${user.id}`);
  await db.update(sessions).set({ mfaPassed: true }).where(eq(sessions.tokenHash, sessionHash));
  await audit({ actor: user, action: "signin.success", subject: ["user", user.id] });
  await count("sign_ins", isStaff(user.role) ? "staff" : "patients");
  return { ok: true };
}

export async function beginMfa(user: User) {
  if (user.demo) throw new Error("Demo accounts are shared, so their sign-in settings cannot change");
  if (user.mfaEnabledAt) throw new Error("Two-step sign-in is already on");
  if (user.mfaSecret) return open(user.mfaSecret);
  const secret = newTotpSecret();
  await db.update(users).set({ mfaSecret: seal(secret) }).where(eq(users.id, user.id));
  return secret;
}
export async function finishMfa(user: User, sessionHash: string, code: string): Promise<Result<{ codes: string[] }>> {
  if (user.demo || user.mfaEnabledAt || !user.mfaSecret) return no("Two-step sign-in is already on.");
  if (!(await allow(`code:${user.id}`, 10, 15))) return no("Too many attempts. Please wait 15 minutes and try again.");
  const step = matchTotp(open(user.mfaSecret), code.replace(/\s/g, ""), null);
  if (step === null) return no("That code is not right. Check the latest code in your app.");
  const codes = Array.from({ length: 8 }, () => newTotpSecret().slice(0, 10));
  await db.transaction(async (tx) => {
    await tx.update(users).set({ mfaEnabledAt: new Date(), mfaLastStep: step }).where(eq(users.id, user.id));
    await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, user.id));
    await tx.insert(recoveryCodes).values(codes.map((c) => ({ userId: user.id, codeHash: sha256(c) })));
    await tx.update(sessions).set({ mfaPassed: true }).where(eq(sessions.tokenHash, sessionHash));
    await tx.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.tokenHash, sessionHash)));
  });
  await clearLimit(`code:${user.id}`);
  await audit({ actor: user, action: "account.two_step_on", subject: ["user", user.id] });
  return { ok: true, codes: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`) };
}

export async function forgotPassword(emailRaw: string, ip: string): Promise<Result> {
  if (!accountsOpen || !mailReady()) return no(NO_MAIL);
  const email = clean(emailRaw);
  if (!(await allow(`forgot-ip:${ip}`, 10, 60)) || !(await allow(`forgot:${email}`, 3, 60))) return { ok: true };
  const [u] = await db.select().from(users).where(eq(users.email, email));
  if (u?.status === "ACTIVE" && !u.demo) {
    const token = await issue(u.id, "RESET_PASSWORD", 1);
    await sendMail({ to: email, subject: `Reset your ${BRAND.name} password`, text: `Choose a new password:\n${url(`/new-password?token=${token}`)}\n\nThis link works once, for one hour. If you did not ask for it, ignore this email. Your password has not changed.` });
  }
  return { ok: true };
}
/** For password resets and staff invitations. Two-step sign-in stays on after a reset. */
export async function setPassword(token: string, password: string): Promise<Result> {
  const r = await redeem(token, ["RESET_PASSWORD", "INVITE"]);
  if (!r) return no("This link has expired or has already been used. Ask for a new one.");
  await db.update(users).set({ passwordHash: await hashPassword(password), status: "ACTIVE", emailVerifiedAt: r.user.emailVerifiedAt ?? new Date() }).where(eq(users.id, r.user.id));
  await db.delete(sessions).where(eq(sessions.userId, r.user.id));
  await audit({ actor: r.user, action: r.kind === "INVITE" ? "account.invite_accepted" : "account.password_reset", subject: ["user", r.user.id] });
  return { ok: true };
}

export async function needsSetup() {
  const [x] = await db.select({ id: users.id }).from(users).where(eq(users.role, "SUPER_ADMIN")).limit(1);
  return !x;
}
/** Creates the first Super Administrator. Works once, and only with the SETUP_TOKEN from the hosting settings. */
export async function firstSetup(input: { token: string; name: string; email: string; password: string }, ip: string): Promise<Result> {
  if (!accountsOpen) return no(CLOSED);
  const expected = process.env.SETUP_TOKEN;
  if (!(await allow(`setup:${ip}`, 5, 60))) return no("Too many attempts. Please wait an hour and try again.");
  if (!expected || sha256(input.token.trim()) !== sha256(expected)) return no("That setup code is not right.");
  const passwordHash = await hashPassword(input.password);
  const u = await db.transaction(async (tx) => {
    await tx.execute(raw`select pg_advisory_xact_lock(4100)`);
    const [taken] = await tx.select({ id: users.id }).from(users).where(eq(users.role, "SUPER_ADMIN")).limit(1);
    if (taken) return null;
    const [row] = await tx.insert(users).values({ email: clean(input.email), name: input.name.trim(), role: "SUPER_ADMIN", passwordHash, emailVerifiedAt: new Date() }).returning();
    return row;
  });
  if (!u) return no("Setup has already been done. Please sign in.");
  await audit({ actor: u, action: "platform.first_setup", subject: ["user", u.id] });
  await indexPerson(u);
  return { ok: true };
}

type Actor = Pick<User, "id" | "name" | "role">;
export async function inviteStaff(actor: Actor, input: { name: string; email: string; role: Role }): Promise<Result> {
  if (!mailReady()) return no(NO_MAIL);
  if (!manageableRoles(actor.role).includes(input.role)) return no("You cannot give someone that role.");
  const email = clean(input.email);
  const [u] = await db.insert(users).values({ email, name: input.name.trim(), role: input.role, status: "INVITED" }).onConflictDoNothing().returning();
  if (!u) return no("There is already an account with that email.");
  const token = await issue(u.id, "INVITE", 72);
  await sendMail({ to: email, subject: `Your ${BRAND.name} staff account`, text: `Hello ${u.name},\n\n${actor.name} has set up a staff account for you. Choose your password:\n${url(`/new-password?token=${token}`)}\n\nThis link works once, for 72 hours. You will also set up two-step sign-in, so have an authenticator app ready on your phone.` });
  await audit({ actor, action: "staff.invited", subject: ["user", u.id], detail: { role: input.role } });
  await indexPerson(u);
  return { ok: true };
}
async function manageable(actor: Actor, userId: string) {
  const [t] = await db.select().from(users).where(eq(users.id, userId));
  if (!t || t.role === "PATIENT" || !can(actor.role, "staff.manage")) return "You cannot change this account.";
  if (t.id === actor.id) return "You cannot change your own access.";
  if (!manageableRoles(actor.role).includes(t.role)) return "You cannot change this account.";
  return t;
}
export async function changeRole(actor: Actor, userId: string, role: Role): Promise<Result> {
  const t = await manageable(actor, userId);
  if (typeof t === "string") return no(t);
  if (!manageableRoles(actor.role).includes(role)) return no("You cannot give someone that role.");
  await db.update(users).set({ role }).where(eq(users.id, t.id));
  await db.delete(sessions).where(eq(sessions.userId, t.id));
  await audit({ actor, action: "staff.role_changed", subject: ["user", t.id], detail: { from: t.role, to: role } });
  await indexPerson({ ...t, role });
  return { ok: true };
}
export async function setSuspended(actor: Actor, userId: string, suspend: boolean): Promise<Result> {
  const t = await manageable(actor, userId);
  if (typeof t === "string") return no(t);
  await db.update(users).set({ status: suspend ? "SUSPENDED" : t.passwordHash ? "ACTIVE" : "INVITED" }).where(eq(users.id, t.id));
  if (suspend) await db.delete(sessions).where(eq(sessions.userId, t.id));
  await audit({ actor, action: suspend ? "staff.suspended" : "staff.restored", subject: ["user", t.id] });
  return { ok: true };
}
