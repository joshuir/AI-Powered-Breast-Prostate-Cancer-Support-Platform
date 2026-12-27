"use server";
import { after } from "next/server";
import { z } from "zod";
import { answer, withStudies, type Reply } from "@/server/assistant";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { count } from "@/server/counts";

const Ask = z.object({ q: z.string().trim().min(1).max(6000), questions: z.array(z.string().max(500)).max(6), detail: z.boolean().optional(), topic: z.string().regex(/^[a-z0-9-]{1,80}$/).optional() });
/** One question to the assistant. Only a total is counted; the words are never stored. */
export async function askAssistant(input: unknown): Promise<{ reply?: Reply; error?: string }> {
  const p = Ask.safeParse(input);
  if (!p.success) return { error: "Write a question, or paste up to 6,000 characters of text." };
  if (!(await allow(`assistant:${await clientIp()}`, 40, 10))) return { error: "Too many questions in a short time. Please wait a few minutes. In an emergency, call 112." };
  const reply = await answer(p.data.q, { questions: p.data.questions, topic: p.data.topic, detail: p.data.detail });
  after(() => count("assistant", reply.kind));
  return { reply };
}

const More = z.object({ q: z.string().trim().min(1).max(500), topic: z.string().regex(/^[a-z0-9-]{1,80}$/).optional() });
/** "Show published studies" under an answer. */
export async function askStudies(input: unknown): Promise<{ studies?: Reply["studies"]; error?: string }> {
  const p = More.safeParse(input); if (!p.success) return { error: "That question is too long." };
  if (!(await allow(`assistant:${await clientIp()}`, 40, 10))) return { error: "Too many questions in a short time. Please wait a few minutes." };
  return { studies: (await withStudies({ kind: "answer", text: "", links: [], sources: [], ai: false }, p.data.q, p.data.topic)).studies };
}
