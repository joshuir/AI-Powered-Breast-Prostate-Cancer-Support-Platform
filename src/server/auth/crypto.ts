import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

const N = 2 ** 17, R = 8, P = 1; // OWASP scrypt minimum
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) =>
  scrypt(pw.normalize("NFKC"), salt, 32, { N, r: R, p: P, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`;
}
const DUMMY = `scrypt$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(32).toString("base64")}`;
/** Takes the same time whether or not the account exists. */
export async function checkPassword(pw: string, stored: string | null | undefined) {
  const [, salt, key] = (stored ?? DUMMY).split("$");
  const same = timingSafeEqual(await derive(pw, Buffer.from(salt, "base64")), Buffer.from(key, "base64"));
  return same && Boolean(stored);
}

/** Without a database only fictional demo records exist, in memory, so a key that lasts as long as they do is enough. */
const memory = globalThis as unknown as { __memoryKey?: Buffer };
export const encKey = () => {
  if (!process.env.DATABASE_URL) return (memory.__memoryKey ??= randomBytes(32));
  const k = Buffer.from(process.env.APP_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes, base64");
  return k;
};
export function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", encKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}
export function open(sealed: string) {
  const [iv, tag, body] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", encKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}

// Two-step codes: RFC 6238, SHA-1, 6 digits, 30 seconds (what authenticator apps expect)
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  let bits = "";
  for (const b of randomBytes(20)) bits += b.toString(2).padStart(8, "0");
  return bits.match(/.{5}/g)!.map((x) => B32[parseInt(x, 2)]).join("");
}
const fromB32 = (s: string) => {
  const bits = [...s].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
};
export function totp(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", fromB32(secret)).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const stepNow = (ms = Date.now()) => Math.floor(ms / 30_000);
/** Returns the matching step, or null. Steps at or before `last` are refused so a code works once. */
export function matchTotp(secret: string, code: string, last: number | null, ms = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  for (const s of [stepNow(ms), stepNow(ms) - 1, stepNow(ms) + 1]) {
    if ((last === null || s > last) && timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code))) return s;
  }
  return null;
}
