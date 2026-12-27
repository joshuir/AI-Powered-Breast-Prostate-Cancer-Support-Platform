"use server";
import { after } from "next/server";
import { z } from "zod";
import { inDanger, answer } from "@/server/assistant";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { count } from "@/server/counts";
import { ASPECTS, compare, makeReport, type Aspect, type Compared, type Report } from "@/server/evidence";

const Slug = z.string().regex(/^[a-z0-9-]{1,80}$/), busy = { error: "Too many reports in a short time. Please wait a few minutes and try again." };
const Ask = z.object({ q: z.string().trim().max(300), cancer: Slug.nullable(), aspect: z.enum(Object.keys(ASPECTS) as [Aspect, ...Aspect[]]).nullable() }).refine((x) => x.q || x.cancer, "Write a question or choose a cancer type");
/** One evidence report. The question is used once to search and is never stored. */
export async function research(input: unknown): Promise<{ report?: Report; urgent?: string; error?: string }> {
  const p = Ask.safeParse(input); if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.q && inDanger(p.data.q)) return { urgent: (await answer(p.data.q, { questions: [] })).text };
  if (!(await allow(`report:${await clientIp()}`, 25, 10))) return busy;
  const report = await makeReport(p.data.q, p.data);
  after(() => count("research", report.aspect));
  return { report };
}
export async function compareCancers(slugs: unknown): Promise<{ rows?: Compared[]; error?: string }> {
  const p = z.array(Slug).min(2).max(3).safeParse(slugs); if (!p.success || new Set(p.data).size !== p.data.length) return { error: "Choose two or three different cancer types" };
  if (!(await allow(`compare:${await clientIp()}`, 60, 10))) return busy;
  return { rows: await compare(p.data) };
}
