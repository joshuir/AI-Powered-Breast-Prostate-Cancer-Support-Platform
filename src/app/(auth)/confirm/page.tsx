import Link from "next/link";
import { Form, Submit } from "@/components/form";
import { confirmEmail } from "@/app/actions";
import { accountsOpen } from "@/db";
import { Closed } from "@/components/closed";
export const metadata = { title: "Confirm your email", referrer: "no-referrer" as const };
// A button, not an automatic check: email scanners open links and would use them up.
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!accountsOpen) return <Closed />;
  const { token = "" } = await searchParams;
  return <><h1>Confirm your email</h1><div className="mt-6"><Form action={confirmEmail} done={<><h2 className="text-2xl">Email confirmed</h2><Link className="btn btn-main mt-6" href="/sign-in">Sign in</Link></>}><input type="hidden" name="token" value={token} /><Submit className="btn btn-main w-full">Confirm my email</Submit></Form></div></>;
}
