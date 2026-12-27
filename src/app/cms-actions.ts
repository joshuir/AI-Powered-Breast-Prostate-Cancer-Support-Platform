"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/actions";
import { requireUser } from "@/server/auth/current";
import { isKind, relearn, restore, review, saveItem, saveSettings, setHidden, type Saved } from "@/server/cms";
import { checkSources } from "@/server/freshness";

const refresh = () => { revalidatePath("/", "layout"); after(relearn); };
const Kind = z.string().refine(isKind), Ref = z.string().min(1).max(100);
export async function saveContent(kind: string, ref: string | null, data: unknown, note: string): Promise<Saved> {
  const { user } = await requireUser("content.edit"), r = await saveItem(user, Kind.parse(kind) as never, ref === null ? null : Ref.parse(ref), data, String(note).slice(0, 200));
  if (r.ok) refresh();
  return r;
}
export async function hideContent(form: FormData) {
  const { user } = await requireUser("content.edit"); await setHidden(user, Kind.parse(form.get("kind")) as never, Ref.parse(form.get("ref")), form.get("do") === "hide"); refresh();
}
export async function reviewContent(form: FormData) {
  const { user } = await requireUser("content.review"); await review(user, z.enum(["article", "topic"]).parse(form.get("kind")), Ref.parse(form.get("ref")), form.get("do") === "approve"); revalidatePath("/", "layout");
}
export async function restoreContent(form: FormData) {
  const { user } = await requireUser("content.edit"), r = await restore(user, z.string().uuid().parse(form.get("id"))); if (r.ok) refresh();
  redirect(`${String(form.get("back")).startsWith("/staff/content") ? form.get("back") : "/staff/content"}?${r.ok ? "restored=1" : "failed=1"}`);
}
export async function saveSite(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser("content.edit"), values = Object.fromEntries([...form].filter(([, v]) => typeof v === "string")) as Record<string, string>, errors = await saveSettings(user, values);
  if (Object.keys(errors).length) return { errors, values, message: "Please check the marked answers." };
  revalidatePath("/", "layout");
  return { ok: true, values, message: "Saved. The website shows it now." };
}
export async function runSourceCheck(): Promise<void> { await requireUser("content.review"); await checkSources(40); revalidatePath("/staff/content/freshness"); }
