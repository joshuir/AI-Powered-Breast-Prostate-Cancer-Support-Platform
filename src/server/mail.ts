import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type Mail = { to: string; subject: string; text: string };
const toFile = () => process.env.MAIL_MODE === "file" || process.env.NODE_ENV !== "production";
const provider = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
/** Anything that depends on an email arriving must check this first. */
export const mailReady = () => toFile() || provider();

/** In development, messages are saved in .dev-mail. In production they go through Resend. */
export async function sendMail(mail: Mail) {
  if (toFile()) {
    const dir = path.join(process.cwd(), ".dev-mail");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${Date.now()}-${mail.to.replace(/[^a-z0-9.@-]/gi, "_")}.txt`), `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }
  if (!provider()) throw new Error("No email provider is connected");
  const r = await resend("/emails", { from: process.env.MAIL_FROM, ...mail });
  if (!r.ok) throw new Error(`Email was not accepted (${r.status})`);
}

const resend = (path: string, body?: object, key?: string) => fetch(`${process.env.RESEND_BASE_URL ?? "https://api.resend.com"}${path}`, { method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", ...(key ? { "idempotency-key": key } : {}) }, body: body ? JSON.stringify(body) : undefined });
/**
 * Asks the provider to send an email at an exact time, up to 30 days ahead (bookings open four weeks ahead).
 * Returns the provider's id, or null when it could not be scheduled; the caller then sends it itself when it is due.
 */
export async function scheduleMail(mail: Mail, at: Date, key: string): Promise<string | null> {
  if (toFile() || !provider() || at.getTime() > Date.now() + 30 * 86_400_000) return null;
  try {
    const r = await resend("/emails", { from: process.env.MAIL_FROM, ...mail, scheduled_at: at.toISOString() }, key);
    if (!r.ok) throw new Error(`refused (${r.status})`);
    return ((await r.json()) as { id?: string }).id ?? null;
  } catch (e) { console.error("Reminder email could not be scheduled:", (e as Error).message); return null; }
}
export async function cancelMail(id: string) {
  try { const r = await resend(`/emails/${encodeURIComponent(id)}/cancel`); if (!r.ok) throw new Error(`refused (${r.status})`); }
  catch (e) { console.error("Scheduled email could not be cancelled:", (e as Error).message); }
}
