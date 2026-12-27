import "server-only";
import { sql as raw, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { searchDocuments, type users } from "@/db/schema";
import { isStaff, permissionsOf, ROLES, type Role } from "./permissions";
import { embeddingsReady, nearest } from "./ai";
import { near } from "./meaning";

export type Hit = { id: string; kind: string; title: string; summary: string; url: string; specialty: string | null; score: number };
export const KINDS: Record<string, string> = { cancer: "Cancer types", explainer: "Explainers", section: "Encyclopaedia sections", topic: "Breast and prostate guides", term: "Medical words", faq: "Questions", source: "Trusted sources", page: "About the platform", person: "Accounts", record: "My records", appointment: "My appointments" };
/** Filter chips can ask for a group of kinds. */
const GROUPS: Record<string, string[]> = { cancer: ["cancer", "explainer"], section: ["section"], topic: ["topic"], term: ["term"], faq: ["faq"], source: ["source"] };

/** Everyday words people type, matched to the words our pages use. */
const SAME: Record<string, string> = {
  pee: "urine", peeing: "urine", wee: "urine", urinate: "urine", urinating: "urine", sperm: "semen", armpit: "underarm",
  boob: "breast", boobs: "breast", chemo: "chemotherapy", operation: "surgery",
  op: "surgery", tumor: "tumour", tumors: "tumours", men: "male", inherited: "family", genetic: "gene", sad: "distress", worried: "distress", prostrate: "prostate",
  // American spellings and common misspellings, to the spelling our pages use
  leukemia: "leukaemia", anemia: "anaemia", esophageal: "oesophageal", esophagus: "oesophagus", hemorrhage: "bleeding", estrogen: "oestrogen", pediatric: "children", paediatric: "children", uterine: "womb", uterus: "womb", endometrial: "womb",
  colorectal: "bowel", colon: "bowel", rectal: "bowel", gastric: "stomach", hepatic: "liver", renal: "kidney", pulmonary: "lung", oral: "mouth", cervix: "cervical", ovary: "ovarian", ovaries: "ovarian",
  poo: "poo", stool: "poo", stools: "poo", faeces: "poo", feces: "poo", tummy: "tummy", belly: "tummy", stomachache: "tummy", abdominal: "tummy", abdomen: "tummy",
  jaundiced: "jaundice", yellow: "jaundice", lump: "lump", bump: "lump", swelling: "lump", mole: "mole", hoarse: "hoarse", hoarseness: "hoarse",
  cough: "cough", coughing: "cough", tired: "tiredness", tiredness: "tiredness", fatigue: "tiredness", exhausted: "tiredness", thin: "weight", slimming: "weight",
  radiation: "radiotherapy", immunotherapy: "immunotherapy", spread: "metastasis", spreading: "metastasis", metastatic: "metastasis",
  smoking: "smoking", cigarettes: "smoking", tobacco: "smoking", hepatitis: "hepatitis", hpv: "hpv", hiv: "hiv", bilharzia: "schistosomiasis",
};
/** Question words that tell us which part of an entry someone wants. */
const INTENTS: [RegExp, string][] = [
  [/\b(symptom|symptoms|sign|signs|warning|feel)\b/, "symptoms"], [/\b(cause|causes|caused|risk|risks|why|who gets|hereditary|inherit\w*|genetic|runs? in)\b/, "causes"], [/\b(prevent\w*|avoid|stop getting|vaccine|vaccination)\b/, "prevention"],
  [/\b(screen|screening|check-up|checkup|early detection)\b/, "screening"], [/\b(diagnos\w*|test|tests|tested|biopsy|scan|confirm)\b/, "diagnosis"], [/\b(stage|stages|staging|grade|spread)\b/, "stages"],
  [/\b(treat\w*|cure|cured|curable|therapy|surgery|chemo\w*|radiotherapy|medicine)\b/, "treatment"], [/\b(urgent|emergency|immediately)\b/, "urgent"],
];
export function intentOf(q: string): string | null { const t = q.toLowerCase(); return INTENTS.find(([r]) => r.test(t))?.[1] ?? null; }
/** Things people feel or see. They want the warning signs page, not the word itself. */
const SIGNS = /\b(lump|lumps|pain|bleeding|blood|cough|swelling|tired|tiredness|jaundice|yellow|itch\w*|sore|sores|ulcer|rash|bloat\w*|weight loss|discharge)\b/i;
const DEFINE = /\b(what is|what's|whats|what are|meaning|mean|means|define|definition)\b/;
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

export async function search(q: string, viewer: { id: string; role: Role } | null, opts: { kind?: string; specialty?: string; system?: string; limit?: number } = {}): Promise<Hit[]> {
  const ws = words(q);
  if (!ws.length) return [];
  // each word: itself, its everyday equivalent, or a word starting with it
  const ts = ws.map((w) => (SAME[w] && SAME[w] !== w ? `(${w}:* | ${SAME[w]}:*)` : `${w}:*`));
  const phrase = ws.map((w) => SAME[w] ?? w).join(" ");
  const all = ts.join(" & "), any = ts.join(" | ");
  const intent = intentOf(q), define = DEFINE.test(q.toLowerCase());
  const kinds = opts.kind ? GROUPS[opts.kind] ?? [opts.kind] : null;
  const own = viewer && !opts.kind && !opts.specialty && !opts.system ? await ownThings(q, viewer) : [];
  const rows = await db.execute<Hit>(raw`
    with q as (select to_tsquery('english', ${all}) a, to_tsquery('english', ${any}) o)
    select d.id, d.kind, d.title, d.summary, d.url, d.specialty,
      (ts_rank(d.tsv, q.o) + case when d.tsv @@ q.a then 1 else 0 end
        + 1.6 * word_similarity(${phrase}, d.title) + case when lower(d.title) = ${phrase} then 1 else 0 end
        + case when ${intent}::text is not null and d.kind = 'section' and d.url like '%#' || ${intent ?? ""} and d.tsv @@ q.a then 1.4 else 0 end
        + case when ${SIGNS.test(q)} and d.url like '%symptoms' and d.tsv @@ q.a then 1.2 else 0 end
        + case when ${define} and d.kind in ('term', 'explainer') then 0.6 else 0 end
        + case when ${intent}::text is null and not ${define} and d.kind = 'cancer' then 0.3 else 0 end
        - case when d.kind = 'source' then 0.4 else 0 end)::float as score
    from search_documents d, q
    where ${visibleTo(viewer)}
      and (d.tsv @@ q.o or word_similarity(${phrase}, d.title) > 0.45)
      ${kinds ? raw`and d.kind in (${raw.join(kinds.map((k) => raw`${k}`), raw`, `)})` : raw``}
      ${opts.specialty ? raw`and d.specialty = ${opts.specialty}` : raw``}
      ${opts.system ? raw`and d.system = ${opts.system}` : raw``}
    order by score desc, d.title limit ${opts.limit ?? 30}`);
  let hits = [...rows];
  hits = await blendMeaning(q, hits, opts);
  const best = hits[0]?.score ?? 0;
  return [...own, ...hits.filter((h) => h.score >= best * 0.25)];
}

/**
 * Adds pages that match by meaning (src/server/meaning.ts, and OpenAI's vectors too when a key is set).
 * Public documents only, so it can never reveal anything private. Lists are merged by rank.
 */
async function blendMeaning(q: string, hits: Hit[], opts: { kind?: string; specialty?: string; system?: string; limit?: number }): Promise<Hit[]> {
  const ws = words(q);
  if (ws.length < 2) return hits;
  const everyday = q + " " + ws.map((w) => SAME[w] ?? "").join(" ");
  const lists = await Promise.all([near(everyday, 12).catch(() => []), embeddingsReady() ? nearest(q, 12).catch(() => []) : []]);
  const kinds = opts.kind ? GROUPS[opts.kind] ?? [opts.kind] : null, top = hits[0]?.score ?? 1;
  const out = new Map<string, Hit>(), rrf = (rank: number) => 1 / (6 + rank);
  hits.forEach((h, i) => out.set(h.id, { ...h, score: h.score / top + rrf(i) * 5 }));
  for (const list of lists) list.filter((n) => (!kinds || kinds.includes(n.kind)) && (!opts.specialty || n.specialty === opts.specialty) && (!opts.system || n.system === opts.system)).forEach((n, i) => {
    const was = out.get(n.id), add = rrf(i) * 5 * Math.min(1, n.s / 0.7);
    out.set(n.id, was ? { ...was, score: was.score + add } : { id: n.id, kind: n.kind, title: n.title, summary: n.summary, url: n.url, specialty: n.specialty, score: 0.35 + add });
  });
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 30);
}

/**
 * A signed-in person's own patients, appointments, documents and messages, found by name, type or date.
 * Read live and never copied into the index. Nothing clinical is searched, because it is encrypted.
 */
async function ownThings(q: string, v: { id: string; role: Role }): Promise<Hit[]> {
  const ws = q.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).slice(0, 5); if (!ws.length) return [];
  const all = (text: SQL) => raw.join(ws.map((w) => raw`${text} ilike ${"%" + w + "%"}`), raw` and `), clinician = permissionsOf(v.role).includes("records.view_assigned"), row = (r: { id: string; title: string; summary: string; url: string }, kind: string): Hit => ({ ...r, kind, specialty: null, score: 9 });
  const visit = raw`to_char(a.starts_at at time zone 'UTC', 'FMDD FMMonth YYYY, HH24:MI') || case when a.mode = 'VIRTUAL' then ' online' else ' in person' end || ' ' || lower(a.status::text)`;
  type R = { id: string; title: string; summary: string; url: string };
  if (v.role === "PATIENT") {
    const [appts, docs] = await Promise.all([
      db.execute<R>(raw`select 'a:' || a.id id, 'Appointment with ' || u.name title, ${visit} summary, '/account/appointments' url from appointments a join users u on u.id = a.practitioner_id where a.patient_id = ${v.id} and ${all(raw`('appointment visit ' || u.name || ' ' || ${visit})`)} order by a.starts_at desc limit 4`),
      db.execute<R>(raw`select 'd:' || d.id id, d.kind || case when d.body_part <> '' then ', ' || d.body_part else '' end title, 'Added ' || to_char(d.created_at, 'FMDD FMMonth YYYY') summary, '/account/documents/' || d.id || '/view' url from documents d where d.patient_id = ${v.id} and d.ready and ${all(raw`('document scan report ' || d.kind || ' ' || d.body_part || ' ' || to_char(d.created_at, 'FMMonth YYYY'))`)} order by d.created_at desc limit 4`),
    ]);
    return [...[...appts].map((r) => row(r, "appointment")), ...[...docs].map((r) => row(r, "record"))];
  }
  if (!clinician) return [];
  const mine = raw`exists (select 1 from care_assignments c join practitioners p on p.user_id = c.practitioner_id where c.patient_id = u.id and c.practitioner_id = ${v.id} and c.ended_at is null and p.verified_at is not null)`;
  const [people, appts] = await Promise.all([
    db.execute<R>(raw`select 'p:' || u.id id, u.name title, 'Patient record' summary, '/clinic/patients/' || u.id url from users u where u.role = 'PATIENT' and ${mine} and ${all(raw`('patient record ' || u.name)`)} order by u.name limit 5`),
    db.execute<R>(raw`select 'a:' || a.id id, 'Appointment with ' || u.name title, ${visit} summary, '/clinic/appointments' || case a.status when 'CONFIRMED' then '' when 'COMPLETED' then '?show=completed' else '?show=cancelled' end || '#a-' || a.id url from appointments a join users u on u.id = a.patient_id where a.practitioner_id = ${v.id} and ${all(raw`('appointment visit ' || u.name || ' ' || ${visit})`)} order by a.starts_at desc limit 5`),
  ]);
  return [...[...people].map((r) => row(r, "record")), ...[...appts].map((r) => row(r, "appointment"))];
}

/** Quick completions: titles and other names that start with what has been typed. Public only. */
export async function suggest(q: string): Promise<{ text: string; url: string; kind: string }[]> {
  const t = q.toLowerCase().replace(/[^a-z0-9 '-]/g, " ").trim();
  if (t.length < 2) return [];
  return [...await db.execute<{ text: string; url: string; kind: string }>(raw`
    select title as text, url, kind from search_documents
    where visibility = 'PUBLIC' and kind in ('cancer', 'term', 'explainer', 'topic') and (lower(title) like ${t + "%"} or lower(title) like ${"% " + t + "%"} or lower(body) like ${"% " + t + "%"} and kind = 'cancer')
    order by (lower(title) like ${t + "%"}) desc, case kind when 'cancer' then 0 when 'explainer' then 1 when 'term' then 2 else 3 end, length(title) limit 6`)];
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
        select distinct unnest(regexp_split_to_array(lower(title || ' ' || summary), '[^a-z0-9]+')) word from search_documents where visibility = 'PUBLIC' and kind <> 'source') x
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
