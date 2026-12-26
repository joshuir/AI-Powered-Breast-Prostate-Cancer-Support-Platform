import Link from "next/link";
import { notFound } from "next/navigation";
import { Field, Form, Submit } from "@/components/form";
import { firstSetup } from "@/app/actions";
import { needsSetup } from "@/server/auth/service";
import { accountsOpen } from "@/db";
import { Closed } from "@/components/closed";
export const metadata = { title: "First setup" };
export default async function Page() {
  if (!accountsOpen) return <Closed />;
  if (!(await needsSetup())) notFound();
  return <><h1>Set up the platform</h1><p className="mb-8 mt-2 text-soft">Creates the first Super Administrator. This page closes for good afterwards.</p><Form action={firstSetup} done={<><h2 className="text-2xl">Your account is ready</h2><p className="mt-3">Next, sign in and turn on two-step sign-in. Have an authenticator app ready.</p><Link className="btn btn-main mt-6" href="/sign-in">Sign in</Link></>}><Field label="Setup code" name="token" autoComplete="off" hint="The SETUP_TOKEN value from the hosting settings." /><Field label="Full name" name="name" autoComplete="name" /><Field label="Email" name="email" type="email" autoComplete="username" /><Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters." /><Submit className="btn btn-main w-full">Create administrator</Submit></Form></>;
}
