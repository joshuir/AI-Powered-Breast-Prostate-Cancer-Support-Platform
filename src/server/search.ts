import "server-only";
import { sql as raw, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { searchDocuments, type users } from "@/db/schema";
import { isStaff, permissionsOf, ROLES, type Role } from "./permissions";

export type Hit = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null; score: number };
export const KINDS: Record<string, string> = { topic: "Health information", term: "Medical words", faq: "Questions", page: "About the platform", person: "Accounts", record: "Records", appointment: "Appointments" };

/** Everyday words people type, matched to the words our pages use. */
const SAME: Record<string, string> = {
  pee: "urine", peeing: "urine", wee: "urine", urinate: "urine", urinating: "urine", sperm: "semen", armpit: "underarm",
  boob: "breast", boobs: "breast", chemo: "chemotherapy", radiotherapy: "radiation", scan: "imaging", operation: "surgery",
  op: "surgery", tumour: "tumor", men: "male", inherited: "family", genetic: "gene", sad: "distress", worried: "distress", prostrate: "prostate",
};
const STOP = new Set("a an and are at be can do does for from get have how i in is it me my of on or should so that the this to was what when where which who why will with you your".split(" "));

export function words(q: string) {
  const all = q.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean).slice(0, 12);
  const kept = all.filter((w) => !STOP.has(w));
  return kept.length ? kept : all;
}

/** The only place visibility is decided. It is part of the query, so a hidden row never leaves the database. */
export function visibleTo(viewer: { id: string; role: Role } | null): SQL {
  const open = raw`d.visibility = 'PUBLIC'`;
  if (!viewer) return open;
  if (!isStaff(viewer.role)) return raw`(${open} or (d.visibility = 'PATIENT' and d.patient_id = ${viewer.id}))`;
  const perms = permissionsOf(viewer.role);
  const parts = [open];
  if (perms.length) parts.push(raw`(d.visibility = 'STAFF' and d.permission in (${raw.join(perms.map((p) => raw`${p}`), raw`, `)}))`);
  if (perms.includes("records.view_assigned")) parts.push(raw`(d.visibility = 'PATIENT' and exists (
    select 1 from care_assignments c join practitioners p on p.user_id = c.practitioner_id
    where c.patient_id = d.patient_id and c.practitioner_id = ${viewer.id} and c.ended_at is null and p.verified_at is not null))`);
  return raw`(${raw.join(parts, raw` or `)})`;
}

export async function search(q: string, viewer: { id: string; role: Role } | null, opts: { kind?: string; specialty?: string; limit?: number } = {}): Promise<Hit[]> {
  const ws = words(q);
  if (!ws.length) return [];
  // each word: itself, its everyday equivalent, or a word starting with it
  const ts = ws.map((w) => (SAME[w] && SAME[w] !== w ? `(${w}:* | ${SAME[w]}:*)` : `${w}:*`));
  const phrase = ws.map((w) => SAME[w] ?? w).join(" ");
  const all = ts.join(" & "), any = ts.join(" | ");
  const rows = await db.execute<Hit>(raw`
    with q as (select to_tsquery('english', ${all}) a, to_tsquery('english', ${any}) o)
    select d.id, d.kind, d.title, d.summary, d.url, d.specialty,
      (ts_rank(d.tsv, q.o) + case when d.tsv @@ q.a then 1 else 0 end
        + 1.6 * word_similarity(${phrase}, d.title) + case when lower(d.title) = ${phrase} then 1 else 0 end)::float as score
    from search_documents d, q
    where ${visibleTo(viewer)}
      and (d.tsv @@ q.o or word_similarity(${phrase}, d.title) > 0.45)
      ${opts.kind ? raw`and d.kind = ${opts.kind}` : raw``}
      ${opts.specialty ? raw`and d.specialty = ${opts.specialty}` : raw``}
    order by score desc, d.title limit ${opts.limit ?? 30}`);
  const hits = [...rows], best = hits[0]?.score ?? 0;
  return hits.filter((h) => h.score >= best * 0.25);
}

/** Closest known title words, for "Did you mean". Public words only. */
export async function didYouMean(q: string): Promise<string | null> {
  const ws = words(q);
  if (!ws.length) return null;
  const out: string[] = [];
  let changed = false;
  for (const w of ws) {
    if (SAME[w]) { out.push(SAME[w]); changed = true; continue; }
    const [r] = await db.execute<{ word: string; s: number }>(raw`
      select word, similarity(word, ${w})::float s from (
        select distinct unnest(regexp_split_to_array(lower(title || ' ' || summary), '[^a-z0-9]+')) word from search_documents where visibility = 'PUBLIC') x
      where length(word) > 3 order by s desc limit 1`);
    if (r && r.word !== w && r.s > 0.35 && r.s < 1) { out.push(r.word); changed = true; } else out.push(w);
  }
  return changed ? out.join(" ") : null;
}

type Person = Pick<typeof users.$inferSelect, "id" | "name" | "email" | "role">;
export async function indexPerson(u: Person) {
  const staff = u.role !== "PATIENT";
  const row = { kind: "person", title: u.name, summary: staff ? ROLES[u.role] : "Patient account", body: u.email, url: staff ? "/staff/people" : "/staff/patients", visibility: "STAFF" as const, permission: staff ? "staff.view" : "patients.list" };
  await db.insert(searchDocuments).values({ id: `person:${u.id}`, ...row }).onConflictDoUpdate({ target: searchDocuments.id, set: row });
}
