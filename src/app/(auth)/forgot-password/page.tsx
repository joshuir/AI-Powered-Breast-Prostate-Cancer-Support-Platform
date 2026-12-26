import Link from "next/link";
import { Field, Form, Submit } from "@/components/form";
import { forgotPassword } from "@/app/actions";
import { accountsOpen } from "@/db";
import { Closed } from "@/components/closed";
export const metadata = { title: "Reset your password" };
export default function Page() {
  if (!accountsOpen) return <Closed />;
  return <><h1>Reset your password</h1><p className="mb-8 mt-2 text-soft">We will email you a link to choose a new one.</p><Form action={forgotPassword} done={<><h2 className="text-2xl">Check your email</h2><p className="mt-3">If there is an active account with that address, a link is on its way. It works for one hour.</p></>}><Field label="Email" name="email" type="email" autoComplete="email" /><Submit className="btn btn-main w-full">Send link</Submit></Form><p className="mt-6"><Link className="link" href="/sign-in">Back to sign in</Link></p></>;
}
