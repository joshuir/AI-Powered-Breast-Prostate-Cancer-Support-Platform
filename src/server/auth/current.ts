import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { can, isStaff, type Permission } from "@/server/permissions";
import { readSession } from "./service";

const secure = () => (process.env.APP_URL ?? "").startsWith("https://");
export const cookieName = () => (secure() ? "__Host-session" : "session");
export async function setSessionCookie(token: string, maxAge: number) {
  (await cookies()).set(cookieName(), token, { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge });
}
export const sessionToken = async () => (await cookies()).get(cookieName())?.value;
export const current = cache(async () => readSession(await sessionToken()));
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}
/** For pages and actions. Sends people to the step they still need, and hides what they may not see. */
export async function requireUser(permission?: Permission) {
  const s = await current();
  if (!s) redirect("/sign-in");
  if (s.stage === "CODE") redirect("/two-step");
  if (s.stage === "SET_UP_CODE") redirect("/two-step/set-up");
  if (permission && !can(s.user.role, permission)) redirect(isStaff(s.user.role) ? "/staff" : "/account");
  return s;
}
