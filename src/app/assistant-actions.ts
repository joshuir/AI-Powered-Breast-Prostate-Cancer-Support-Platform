"use server";
import { after } from "next/server";
import { z } from "zod";
import { answer, type Reply } from "@/server/assistant";
import { clientIp } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { count } from "@/server/counts";

const Ask = z.object({ q: z.string().trim().min(1).max(500), questions: z.array(z.string().max(500)).max(6), topic: z.string().regex(/^[a-z0-9-]{1,80}$/).optional() });
/** One question to the assistant. Only a total is counted; the words are never stored. */
export async function askAssistant(input: unknown): Promise<{ reply?: Reply; error?: string }> {
  const p = Ask.safeParse(input);
  if (!p.success) return { error: "Write a question of up to 500 characters." };
  if (!(await allow(`assistant:${await clientIp()}`, 40, 10))) return { error: "Too many questions in a short time. Please wait a few minutes. In an emergency, call 112." };
  const reply = await answer(p.data.q, { questions: p.data.questions, topic: p.data.topic });
  after(() => count("assistant", reply.kind));
  return { reply };
}
