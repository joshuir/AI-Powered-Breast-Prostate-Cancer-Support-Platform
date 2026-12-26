import Link from "next/link";
import { Field, Form, Submit } from "@/components/form";
import { demoOn } from "@/db";
import { signIn } from "@/app/actions";
export const metadata = { title: "Sign in" };
export default function Page() {
  return <><h1>Sign in</h1><p className="mb-8 mt-2 text-soft">Patients and staff use the same page.{demoOn && " If you were given a demo account, use it here."}</p><Form action={signIn}><Field label="Email" name="email" type="email" autoComplete="username" /><Field label="Password" name="password" type="password" autoComplete="current-password" /><Submit className="btn btn-main w-full">Sign in</Submit></Form><p className="mt-6 flex flex-wrap justify-between gap-3"><Link className="link inline-flex min-h-11 items-center" href="/forgot-password">Forgotten password</Link><Link className="link inline-flex min-h-11 items-center" href="/register">Create an account</Link></p></>;
}
