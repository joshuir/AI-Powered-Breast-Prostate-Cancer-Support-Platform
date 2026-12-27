"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { dataOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { allow } from "@/server/auth/rate";
import { isClinician } from "@/server/permissions";
import { sendMessage, thread, type Line } from "@/server/messages";

const Id = z.string().uuid();
export async function readThread(other: string): Promise<{ lines: Line[]; canWrite: boolean } | null> {
  const { user } = await requireUser(), id = Id.safeParse(other);
  return dataOpen && id.success && (user.role === "PATIENT" || isClinician(user.role)) ? thread(user, id.data) : null;
}
export async function writeMessage(other: string, body: string, documentId?: string): Promise<{ error?: string; lines?: Line[] }> {
  if (!dataOpen) return { error: "Messages need the database, which is not connected yet." };
  const { user } = await requireUser(), p = z.object({ other: Id, body: z.string().trim().min(1, "Write a message first").max(4000, "Use 4,000 characters or fewer"), documentId: Id.optional() }).safeParse({ other, body, documentId: documentId || undefined });
  if (!p.success) return { error: p.error.issues[0].message };
  if (user.role !== "PATIENT" && !isClinician(user.role)) return { error: "Your role cannot send messages to patients." };
  if (!(await allow(`message:${user.id}`, 60, 60))) return { error: "You have sent many messages in a short time. Please wait a while." };
  const error = await sendMessage(user, p.data.other, p.data.body, p.data.documentId);
  if (error) return { error };
  revalidatePath("/account", "layout");
  return { lines: (await thread(user, p.data.other))?.lines };
}
