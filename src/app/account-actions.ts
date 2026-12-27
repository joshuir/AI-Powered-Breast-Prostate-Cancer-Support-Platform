"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { users } from "@/db/schema";
import type { FormState } from "@/app/actions";
import { audit } from "@/server/audit";
import { checkPassword } from "@/server/auth/crypto";
import { requireUser } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { CLOSE_DAYS } from "@/server/housekeeping";
import { notify } from "@/server/notify";

/** Closing an account asks for the password, waits 30 days, and can be undone until then. */
export async function closeAccount(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser();
  if (user.role !== "PATIENT") return { message: "An administrator closes staff accounts." };
  if (user.demo || !accountsOpen) return { message: "This demo account is shared, so it cannot be closed." };
  if (form.get("sure") !== "on") return { errors: { sure: "Tick the box to confirm" } };
  if (!(await allow(`close:${user.id}`, 6, 15))) return { message: "Too many attempts. Please wait 15 minutes and try again." };
  if (!(await checkPassword(String(form.get("password") ?? "").slice(0, 200), user.passwordHash))) return { errors: { password: "That is not your current password" } };
  const deleteAfter = new Date(Date.now() + CLOSE_DAYS * 86_400_000);
  await db.update(users).set({ deleteAfter }).where(eq(users.id, user.id));
  await audit({ actor: user, action: "account.close_requested", subject: ["user", user.id] });
  await notify(user.id, "Your account will be closed", `Your account and everything in it will be deleted in ${CLOSE_DAYS} days. To keep it, sign in and choose “Keep my account”.`, "/account/profile");
  revalidatePath("/account", "layout");
  return { ok: true, message: `Your account closes in ${CLOSE_DAYS} days.` };
}
export async function undoClose() {
  const { user } = await requireUser(); if (!user.deleteAfter) return;
  await db.update(users).set({ deleteAfter: null }).where(eq(users.id, user.id));
  await audit({ actor: user, action: "account.close_cancelled", subject: ["user", user.id] });
  revalidatePath("/", "layout");
}
