import "server-only";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { accountsOpen, db } from "@/db";
import { assessments, careAssignments } from "@/db/schema";
import { DURATIONS, EMERGENCIES, RISKS, SYMPTOMS, type Answers } from "@/content/assessment";
import { seal } from "@/server/auth/crypto";
import { audit } from "@/server/audit";
import { count } from "@/server/counts";
import { notify } from "@/server/notify";
import type { Role } from "@/server/permissions";
import { decide, type Engine } from "./engine";
import { explain, type Explanation } from "./explain";

const pick = <T extends readonly (readonly [string, string])[]>(xs: T) => z.enum(xs.map((x) => x[0]) as [string, ...string[]]);
export const AnswersSchema = z.object({
  age: z.coerce.number().int().min(16, "This check is for people aged 16 and over").max(110),
  sex: z.enum(["female", "male", "intersex", "not_said"]),
  menopause: z.boolean().optional(),
  symptoms: z.array(z.object({ id: z.enum(SYMPTOMS.map((s) => s.id) as [string, ...string[]]), duration: pick(DURATIONS), worse: z.boolean() })).max(SYMPTOMS.length),
  emergencies: z.array(z.enum(EMERGENCIES.map((e) => e.id) as unknown as [string, ...string[]])).max(EMERGENCIES.length),
  smoking: pick(RISKS.smoking), alcohol: pick(RISKS.alcohol),
  family: z.array(pick(RISKS.family)).max(4), conditions: z.array(pick(RISKS.conditions)).max(8),
  story: z.string().max(1000).default(""),
}).transform((a) => ({ ...a, symptoms: a.symptoms.filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i) }));

export type Result = { id?: string; saved: boolean; urgency: Engine["urgency"]; engine: Engine; text: Explanation; mode: "ai" | "practice"; model?: string; at: string };

/** Runs the check. Saves it only for a signed-in patient. Guests get the same result, kept nowhere. */
export async function runAssessment(input: unknown, viewer: { id: string; name: string; role: Role } | null): Promise<{ ok: true; result: Result } | { ok: false; error: string }> {
  const p = AnswersSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check your answers" };
  const a = p.data as Answers;
  const engine = decide(a);
  const { text, mode, model } = await explain(a, engine);
  const at = new Date().toISOString();
  const result: Result = { saved: false, urgency: engine.urgency, engine, text, mode, model, at };
  await count("assessments", engine.urgency);
  if (viewer?.role === "PATIENT" && accountsOpen) {
    const [row] = await db.insert(assessments).values({ patientId: viewer.id, urgency: engine.urgency, mode, model: model ?? null, sealed: seal(JSON.stringify({ answers: a, engine, text })) }).returning({ id: assessments.id });
    result.id = row.id; result.saved = true;
    await audit({ actor: viewer, action: "assessment.saved", subject: ["assessment", row.id], detail: { urgency: engine.urgency, mode } });
    const care = await db.select({ who: careAssignments.practitionerId }).from(careAssignments).where(and(eq(careAssignments.patientId, viewer.id), isNull(careAssignments.endedAt)));
    for (const c of care) await notify(c.who, "A patient completed a symptom check", `One of your patients has a new symptom check to review.`, `/clinic/patients/${viewer.id}`);
  }
  return { ok: true, result };
}
