"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
/** Account navigation. A link is current on its own page and on pages below it (except the overview links). */
export function AppNav({ links }: { links: [string, string, number?][] }) {
  const path = usePathname();
  const on = (h: string) => path === h || (!["/account", "/staff", "/clinic"].includes(h) && path.startsWith(h + "/"));
  const bar = useRef<HTMLElement>(null);
  useEffect(() => { const b = bar.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; }, [path]); // on a phone, keep the current page in view
  return <nav ref={bar} aria-label="Account" className="relative -mx-5 min-w-0 overflow-x-auto px-5 lg:mx-0 lg:overflow-visible lg:px-0"><ul className="flex gap-1 lg:flex-col">{links.map(([t, h, n]) => <li key={h}><Link href={h} aria-current={on(h) ? "page" : undefined} className={`flex min-h-11 items-center justify-between gap-3 whitespace-nowrap rounded-ctl px-4 font-semibold ${on(h) ? "bg-deep text-white" : "hover:bg-line"}`}>{t}{n ? <span className={`grid min-w-6 place-items-center rounded-full px-1.5 text-[13px] ${on(h) ? "bg-white text-deep" : "bg-brand text-white"}`}><span className="sr-only">, </span>{n > 99 ? "99+" : n}<span className="sr-only"> unread</span></span> : null}</Link></li>)}</ul></nav>;
}
