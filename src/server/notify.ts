import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { BRAND } from "@/content/brand";
import { mailReady, sendMail } from "./mail";

/**
 * In-app notification, and an email copy when email sending is connected.
 * Never put symptoms, results or diagnoses in `title` or `body`: emails are not a safe place for them.
 */
export async function notify(userId: string, title: string, body: string, url?: string, opts: { email?: boolean } = { email: true }) {
  await db.insert(notifications).values({ userId, title, body, url });
  if (!opts.email || !mailReady()) return;
  try {
    const [u] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, userId));
    if (u) await sendMail({ to: u.email, subject: `${BRAND.name}: ${title}`, text: `Hello ${u.name.split(" ")[0]},\n\n${body}\n\n${url ? `Open it here: ${process.env.APP_URL}${url}\n\n` : ""}For your privacy, details are shown only after you sign in.\n\n${BRAND.name}` });
  } catch { /* the in-app notification is already saved; email is a convenience */ }
}
