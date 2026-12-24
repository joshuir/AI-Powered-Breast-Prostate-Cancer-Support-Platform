"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function AppNav({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return <nav aria-label="Account" className="-mx-5 overflow-x-auto px-5 lg:mx-0 lg:overflow-visible lg:px-0"><ul className="flex gap-1 lg:flex-col">{links.map(([t, h]) => <li key={h}><Link href={h} aria-current={path === h ? "page" : undefined} className={`flex min-h-11 items-center whitespace-nowrap rounded-ctl px-4 font-semibold ${path === h ? "bg-deep text-white" : "hover:bg-line"}`}>{t}</Link></li>)}</ul></nav>;
}
