import Link from "next/link";
import { Field, Form, Submit } from "@/components/form";
import { newPassword } from "@/app/actions";
import { accountsOpen } from "@/db";
import { Closed } from "@/components/closed";
export const metadata = { title: "Choose a password", referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!accountsOpen) return <Closed />;
  const { token = "" } = await searchParams;
  return <><h1>Choose a password</h1><p className="mb-8 mt-2 text-soft">You will be signed out on every device.</p><Form action={newPassword} done={<><h2 className="text-2xl">Password saved</h2><Link className="btn btn-main mt-6" href="/sign-in">Sign in</Link></>}><input type="hidden" name="token" value={token} /><Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters. A few unrelated words work well." /><Submit className="btn btn-main w-full">Save password</Submit></Form></>;
}
