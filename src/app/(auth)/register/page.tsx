import Link from "next/link";
import { Check, Field, Form, Submit } from "@/components/form";
import { register } from "@/app/actions";
import { accountsOpen } from "@/db";
import { Closed } from "@/components/closed";
export const metadata = { title: "Create a patient account" };
export default function Page() {
  if (!accountsOpen) return <Closed />;
  return <><h1>Create a patient account</h1><p className="mb-8 mt-2 text-soft">Staff accounts are by invitation only.</p>
    <Form action={register} done={<><h2 className="text-2xl">Check your email</h2><p className="mt-3">We have sent you a link to confirm your address. It works for 48 hours.</p></>}>
      <Field label="Full name" name="name" autoComplete="name" /><Field label="Email" name="email" type="email" autoComplete="email" /><Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters. A few unrelated words work well." />
      <div className="space-y-2"><Check name="terms">I agree to the <Link className="link" href="/terms" target="_blank">terms of service</Link>.</Check><Check name="health">I agree that health details I add later may be stored and seen by the clinicians assigned to me, as set out in the <Link className="link" href="/privacy" target="_blank">privacy page</Link>.</Check></div>
      <Submit className="btn btn-main w-full">Create account</Submit>
    </Form><p className="mt-6">Already have an account? <Link className="link" href="/sign-in">Sign in</Link></p></>;
}
