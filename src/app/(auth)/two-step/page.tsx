import { redirect } from "next/navigation";
import { Field, Form, Submit } from "@/components/form";
import { enterCode, signOut } from "@/app/actions";
import { current } from "@/server/auth/current";
export const metadata = { title: "Enter your code" };
export default async function Page() {
  const s = await current();
  if (!s) redirect("/sign-in");
  return <><h1>Enter your code</h1><p className="mb-8 mt-2 text-soft">Open your authenticator app and type the 6-digit code. You can also use a recovery code.</p><Form action={enterCode}><Field label="Code" name="code" autoComplete="one-time-code" inputMode="text" autoFocus /><Submit className="btn btn-main w-full">Continue</Submit></Form><form action={signOut} className="mt-6"><button className="link min-h-11 cursor-pointer">Use a different account</button></form></>;
}
