import "server-only";
import { sql as raw } from "drizzle-orm";
import { db } from "@/db";

/**
 * The only place the platform talks to an AI provider (OpenAI). Swap the provider here.
 * Nothing that identifies a person is ever sent: no names, emails, dates of birth or record numbers.
 * OPENAI_BASE_URL exists so tests can point at a local stand-in.
 */
const KEY = () => process.env.OPENAI_API_KEY ?? "";
const BASE = () => (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
export const aiReady = () => KEY().length > 10;
export const chatModel = () => process.env.OPENAI_MODEL || "gpt-4.1-mini";
const EMBED = "text-embedding-3-small";

async function call<T>(path: string, body: object, timeoutMs: number): Promise<T> {
  const r = await fetch(`${BASE()}${path}`, { method: "POST", headers: { authorization: `Bearer ${KEY()}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`AI provider refused the request (${r.status})`);
  return r.json() as Promise<T>;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 96) {
    const r = await call<{ data: { embedding: number[]; index: number }[] }>("/embeddings", { model: EMBED, input: texts.slice(i, i + 96).map((t) => t.slice(0, 6000)) }, 30_000);
    out.push(...r.data.sort((a, b) => a.index - b.index).map((d) => d.embedding));
  }
  return out;
}

/** Structured answer that must match the JSON schema given. Returns null if the provider fails, so callers can fall back. */
export async function chatJson<T>(system: string, user: string, name: string, schema: object): Promise<{ data: T; model: string } | null> {
  if (!aiReady()) return null;
  try {
    const r = await call<{ model: string; choices: { message: { content: string; refusal?: string } }[] }>("/chat/completions", {
      model: chatModel(), temperature: 0.2, messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
    }, 45_000);
    const c = r.choices[0]?.message;
    if (!c || c.refusal) return null;
    return { data: JSON.parse(c.content) as T, model: r.model };
  } catch { return null; }
}

// ---- meaning-based search over public documents ----
type Vec = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null; system: string | null; v: number[] };
const memo = globalThis as unknown as { __vecs?: { at: number; rows: Vec[] }; __qvec?: Map<string, number[]> };
async function vectors() {
  if (memo.__vecs && Date.now() - memo.__vecs.at < 600_000) return memo.__vecs.rows;
  const rows = await db.execute<Vec>(raw`select id, kind, title, summary, url, specialty, system, embedding v from search_documents where visibility = 'PUBLIC' and embedding is not null`);
  memo.__vecs = { at: Date.now(), rows: [...rows] };
  return memo.__vecs.rows;
}
export function embeddingsReady() { return aiReady() && (memo.__vecs ? memo.__vecs.rows.length > 0 : true); }
export const cosine = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / (Math.sqrt(x * y) || 1); };
export async function nearest(q: string, k: number) {
  const rows = await vectors();
  if (!rows.length) return [];
  memo.__qvec ??= new Map();
  const key = q.toLowerCase().trim();
  let v = memo.__qvec.get(key);
  if (!v) { [v] = await embed([key]); if (memo.__qvec.size > 300) memo.__qvec.clear(); memo.__qvec.set(key, v); }
  return rows.map((r) => ({ ...r, s: cosine(v!, r.v) })).filter((r) => r.s > 0.3).sort((a, b) => b.s - a.s).slice(0, k);
}
