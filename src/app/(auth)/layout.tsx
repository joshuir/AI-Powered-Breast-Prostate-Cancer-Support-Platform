import { connection } from "next/server";
import { dataOpen } from "@/db";
import { Closed } from "@/components/closed";
import { Logo } from "@/components/ui";
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await connection(); // rendered per visit, so the security policy matches its scripts
  return <div className="min-h-dvh bg-mist"><p className="bg-sky px-4 py-2 text-center text-[15px] font-semibold">Test version. Do not enter real medical details.</p><div className="mx-auto w-[min(100%-32px,520px)] py-8 sm:py-14"><Logo /><main id="main" tabIndex={-1} className="mt-8 rounded-box bg-paper p-6 outline-none sm:p-10 [&_h1]:text-[2rem] [&_h1]:tracking-tight">{dataOpen ? children : <Closed />}</main></div></div>;
}
