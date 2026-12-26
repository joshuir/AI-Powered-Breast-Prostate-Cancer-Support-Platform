import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { BRAND } from "@/content/brand";
import { mailReady, sendMail, type Mail } from "./mail";

export const notifyMail = (u: { email: string; name: string }, title: string, body: string, url?: string): Mail => ({ to: u.email, subject: `${BRAND.name}: ${title}`, text: `Hello ${u.name.split(" ")[0]},\n\n${body}\n\n${url ? `Open it here: ${process.env.APP_URL}${url}\n\n` : ""}For your privacy, details are shown only after you sign in.\n\n${BRAND.name}` });

/**
 * In-app notification, and an email copy when email sending is connected.
 * Never put symptoms, results or diagnoses in `title` or `body`: emails are not a safe place for them.
 * Demo accounts have made-up addresses, so nothing is ever emailed to them.
 */
export async function notify(userId: string, title: string, body: string, url?: string, { email = true, inApp = true }: { email?: boolean; inApp?: boolean } = {}) {
  if (inApp) await db.insert(notifications).values({ userId, title, body, url });
  if (!email || !mailReady()) return;
  try {
    const [u] = await db.select({ email: users.email, name: users.name, demo: users.demo }).from(users).where(eq(users.id, userId));
    if (u && !u.demo) await sendMail(notifyMail(u, title, body, url));
  } catch (e) { console.error("Notification email failed:", (e as Error).message); } // the in-app notification is already saved
}
