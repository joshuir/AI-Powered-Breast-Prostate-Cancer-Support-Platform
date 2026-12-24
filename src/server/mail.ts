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
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ from: process.env.MAIL_FROM, ...mail }) });
  if (!r.ok) throw new Error(`Email was not accepted (${r.status})`);
}
