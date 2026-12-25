import "server-only";
import { CANCERS } from "@/content/cancers";
import { SYMPTOMS, URGENCY, type Answers } from "@/content/assessment";
import { aiReady, chatJson } from "@/server/ai";
import type { Engine } from "./engine";

/** What the person sees. The same shape whether written by the AI or by the fixed text. */
export type Explanation = {
  summary: string;
  warningSigns: { sign: string; explanation: string }[];
  possibleCauses: { name: string; kind: "common" | "needs_checking"; explanation: string }[];
  riskFactors: { factor: string; explanation: string }[];
  toInvestigate: { condition: string; why: string }[];
  nextSteps: string[];
  urgentSigns: string[];
  questions: string[];
  cite: string[];
};

/** Words the AI must never say. Any match and its answer is thrown away for the fixed text. */
const FORBIDDEN = [
  // "you have", "you definitely do not have", "you are free of" ... a cancer word: a diagnosis or a false all-clear
  /\byou\b[^.]{0,30}\b(?:have|has|got|are free of|are clear of)\b(?![^.]{0,25}\b(?:family|history|relative|parent|risk|had|screening|test)\b)[^.]{0,40}\b(?:cancer|tumou?r|carcinoma|lymphoma|leuka?emia|sarcoma|melanoma|myeloma|malignan)/i,
  /\b(?:this|it|that)(?: is|'s| confirms| means| looks like)(?: not)? (?:a |an )?(?:[\w-]+ ){0,2}(?:cancer|malignan|tumou?r|carcinoma)/i,
  /\b\d{1,3}(?:\.\d+)?\s?(?:%|per ?cent)\b/i, // no percentage chances
  /\b(?:nothing to worry about|no need to see a doctor|you can ignore)\b/i,
  /\b(?:take|start|stop) (?:\d+ ?mg|antibiotics|chemotherapy|your medicine)\b/i,
];
export const unsafe = (text: string) => FORBIDDEN.some((r) => r.test(text));

/** Strips likely personal details from the person's own words before they leave the server. */
export function scrub(story: string) {
  return story.slice(0, 800)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/\+?\d[\d\s()-]{7,}\d/g, "[number]")
    .replace(/\b(?:my name is|i am called|i'm called)\s+\w+(?:\s+\w+)?/gi, "[name]")
    .replace(/\b(?:mr|mrs|ms|miss|dr)\.?\s+[A-Z][a-z]+/g, "[name]");
}

export function practice(a: Answers, e: Engine): Explanation {
  const u = URGENCY[e.urgency];
  const n = a.symptoms.length;
  return {
    summary: e.urgency === "EMERGENCY" ? "You reported signs that need emergency care. Please get help now." : n ? `You told us about ${n} symptom${n > 1 ? "s" : ""}. Based on fixed safety rules, our advice is: ${u.label.toLowerCase()}. This is not a diagnosis.` : "You did not report any symptoms. If something is worrying you, a health worker is the best person to talk to.",
    warningSigns: e.flags.filter((f) => f.id !== "emergency").map((f) => ({ sign: f.title, explanation: f.why })),
    possibleCauses: [
      ...e.causes.map((c) => ({ name: c.symptom, kind: "common" as const, explanation: `Common causes include ${c.common.join(", ")}.` })),
      ...e.investigate.map((i) => ({ name: i.name, kind: "needs_checking" as const, explanation: `Less often, ${i.why} can be a sign of ${i.name.toLowerCase()}. Only a health worker's examination and tests can tell.` })),
    ],
    riskFactors: e.risks.map((r) => ({ factor: r.factor, explanation: r.explanation })),
    toInvestigate: e.investigate.map((i) => ({ condition: i.name, why: `Because of: ${i.why}.` })),
    nextSteps: e.nextSteps,
    urgentSigns: e.watchFor,
    questions: e.investigate.length ? ["What do you think is causing my symptoms?", "Which tests do I need, and how soon?", "Should I see a specialist?", "What should I do if things get worse before then?"] : ["Could anything else explain how I feel?", "When should I come back if it does not improve?"],
    cite: e.cite,
  };
}

const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["summary", "warningSigns", "possibleCauses", "riskFactors", "toInvestigate", "nextSteps", "questions", "cite"],
  properties: {
    summary: { type: "string" },
    warningSigns: { type: "array", items: { type: "object", additionalProperties: false, required: ["sign", "explanation"], properties: { sign: { type: "string" }, explanation: { type: "string" } } } },
    possibleCauses: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "kind", "explanation"], properties: { name: { type: "string" }, kind: { type: "string", enum: ["common", "needs_checking"] }, explanation: { type: "string" } } } },
    riskFactors: { type: "array", items: { type: "object", additionalProperties: false, required: ["factor", "explanation"], properties: { factor: { type: "string" }, explanation: { type: "string" } } } },
    toInvestigate: { type: "array", items: { type: "object", additionalProperties: false, required: ["condition", "why"], properties: { condition: { type: "string" }, why: { type: "string" } } } },
    nextSteps: { type: "array", items: { type: "string" } },
    questions: { type: "array", items: { type: "string" } },
    cite: { type: "array", items: { type: "string" } },
  },
};

const SYSTEM = `You help people in Ghana and the UK understand symptoms they reported to a cancer information service. You are not a doctor.
Rules you must follow:
- Never say or imply that the person has or does not have cancer or any disease. Use "can be caused by", "may need checking for".
- Never give a percentage, odds or chance.
- Never change the urgency you are given. Repeat its meaning in plain words.
- Always name common, non-cancer causes first, then what may need checking.
- Use only the reference notes provided. In "cite", list only source keys that appear in those notes.
- Never recommend, start or stop any medicine.
- Use plain, kind, British English at a reading age of about 12. Short sentences.
- Keep each explanation under 45 words. At most 6 items in each list.`;

/** Asks the AI for a personal explanation. Falls back to the fixed text if it is not available or breaks a rule. */
export async function explain(a: Answers, e: Engine): Promise<{ text: Explanation; mode: "ai" | "practice"; model?: string }> {
  const base = practice(a, e);
  if (!aiReady() || e.urgency === "EMERGENCY") return { text: base, mode: "practice" };
  const slugs = new Set([...e.investigate.map((i) => i.slug), ...a.symptoms.flatMap((s) => SYMPTOMS.find((x) => x.id === s.id)?.cancers.slice(0, 1) ?? [])]);
  const notes = CANCERS.filter((c) => slugs.has(c.slug)).slice(0, 5).map((c) => `[${c.name}] sources: ${c.src.join(", ")}\nSymptoms: ${c.symptoms.join("; ")}\nRisk factors: ${c.risks.join("; ")}\nTests: ${c.diagnosis.join("; ")}`).join("\n\n");
  const allowed = new Set([...CANCERS.filter((c) => slugs.has(c.slug)).flatMap((c) => c.src), ...e.cite]);
  const person = {
    ageBand: `${Math.floor(a.age / 10) * 10}s`, sex: a.sex, menopause: a.menopause ?? null,
    symptoms: a.symptoms.map((s) => ({ symptom: SYMPTOMS.find((x) => x.id === s.id)?.label, duration: s.duration, gettingWorse: s.worse })),
    smoking: a.smoking, alcohol: a.alcohol, familyHistory: a.family, conditions: a.conditions, inTheirWords: a.story ? scrub(a.story) : "",
  };
  const user = `URGENCY (fixed, do not change): ${URGENCY[e.urgency].label}. ${URGENCY[e.urgency].when}
WARNING SIGNS FOUND BY THE SAFETY RULES: ${JSON.stringify(e.flags.map((f) => ({ sign: f.title, why: f.why })))}
COMMON CAUSES TO MENTION: ${JSON.stringify(e.causes)}
RISK FACTORS: ${JSON.stringify(e.risks.map((r) => r.factor))}
WHAT THE PERSON REPORTED: ${JSON.stringify(person)}
REFERENCE NOTES:
${notes || "(none)"}`;
  const r = await chatJson<Omit<Explanation, "urgentSigns">>(SYSTEM, user, "symptom_explanation", SCHEMA);
  if (!r) return { text: base, mode: "practice" };
  const d = r.data, cap = <T,>(xs: T[], n = 6) => (Array.isArray(xs) ? xs.slice(0, n) : []);
  const text: Explanation = {
    summary: String(d.summary).slice(0, 600),
    warningSigns: cap(d.warningSigns), possibleCauses: cap(d.possibleCauses, 8), riskFactors: cap(d.riskFactors), toInvestigate: cap(d.toInvestigate, 4),
    // the fixed next steps always come first, so the urgency message can never be lost
    nextSteps: [...base.nextSteps.slice(0, 1), ...cap(d.nextSteps, 4).filter((x) => x !== base.nextSteps[0])],
    urgentSigns: base.urgentSigns, questions: cap(d.questions, 5),
    cite: [...new Set(cap(d.cite, 12).filter((k) => allowed.has(k)))],
  };
  if (unsafe(JSON.stringify(text))) return { text: base, mode: "practice" };
  if (!text.cite.length) text.cite = base.cite;
  return { text, mode: "ai", model: r.model };
}
