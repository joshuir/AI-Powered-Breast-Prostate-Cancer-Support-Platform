import { connection } from "next/server";
import Link from "next/link";
import { Logo } from "@/components/ui";
export const metadata = { title: "Page not found" };
export default async function NotFound() {
  await connection();
  return <main id="main" className="wrap grid min-h-dvh content-center py-20"><Logo /><h1 className="mt-10">Page not found</h1><p className="mt-4 text-xl text-soft">The address may be wrong, or the page may have moved.</p><div className="mt-8 flex flex-wrap gap-3"><Link className="btn btn-main" href="/">Go to the homepage</Link><Link className="btn btn-line" href="/search">Search the site</Link></div></main>;
}
