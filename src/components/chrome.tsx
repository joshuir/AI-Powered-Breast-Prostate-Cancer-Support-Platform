"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { List, X } from "@phosphor-icons/react";

export function Nav({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return <nav aria-label="Main" className="hidden lg:block"><ul className="flex">{links.map(([t, h]) => { const on = path === h || path.startsWith(h + "/"); return <li key={h}><Link href={h} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center rounded-full px-4 font-semibold hover:bg-mist ${on ? "bg-mist" : ""}`}>{t}</Link></li>; })}</ul></nav>;
}
export function Menu({ links, signedIn }: { links: [string, string][]; signedIn: string | null }) {
  const ref = useRef<HTMLDialogElement>(null), path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => { ref.current?.close(); }, [path]);
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => { ref.current?.showModal(); setOpen(true); }} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist"><List className="size-7" aria-hidden /></button>
      <dialog ref={ref} aria-label="Menu" onClose={() => setOpen(false)} className="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-5">
        <div className="flex h-full flex-col">
          <button type="button" aria-label="Close menu" onClick={() => ref.current?.close()} className="grid size-11 cursor-pointer place-items-center self-end rounded-full hover:bg-mist"><X className="size-7" aria-hidden /></button>
          <nav aria-label="Menu" className="mt-4 flex-1"><ul>{links.map(([t, h]) => <li key={h}><Link href={h} onClick={() => ref.current?.close()} className="flex min-h-14 items-center border-b border-line font-head text-2xl font-semibold">{t}</Link></li>)}</ul></nav>
          <div className="grid gap-3 pb-4">{signedIn ? <Link href={signedIn} className="btn btn-main">Go to my account</Link> : <><Link href="/register" className="btn btn-main">Create an account</Link><Link href="/sign-in" className="btn btn-line">Sign in</Link></>}</div>
        </div>
      </dialog>
    </div>
  );
}

const GROUP = (p: string) => (/^\/(privacy|terms|safety)/.test(p) ? "policies" : /^\/(about|professionals|how-it-works|contact)/.test(p) ? "about" : p === "/" ? "home" : "health-information");
declare global { interface Window { dataLayer?: unknown[] } }
/**
 * Google Analytics, only after a visitor agrees. It is told the page GROUP, never the page,
 * because "prostate-cancer/symptoms" would tell Google about someone's health.
 */
export function Consent({ gaId, nonce }: { gaId?: string; nonce?: string }) {
  const [choice, setChoice] = useState<string | null>("loading"), path = usePathname(), loaded = useRef(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved choice exists only in the browser, so it is read after the first render
  useEffect(() => { setChoice(localStorage.getItem("analytics")); const reopen = () => setChoice(null); addEventListener("consent:open", reopen); return () => removeEventListener("consent:open", reopen); }, []);
  useEffect(() => {
    if (!gaId || choice !== "yes") return;
    const gtag = function () { window.dataLayer!.push(arguments); } as (...a: unknown[]) => void; // eslint-disable-line
    window.dataLayer ??= [];
    const page = { page_location: `${location.origin}/${GROUP(path)}`, page_title: GROUP(path), page_referrer: "" };
    if (!loaded.current) {
      loaded.current = true;
      gtag("js", new Date());
      gtag("config", gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, ...page });
      const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`; s.nonce = nonce; document.head.append(s);
    }
    gtag("set", page); gtag("event", "page_view", page);
  }, [choice, path, gaId, nonce]);
  if (!gaId || choice) return null;
  const pick = (v: string) => { localStorage.setItem("analytics", v); setChoice(v); if (v === "no" && loaded.current) location.reload(); };
  return (
    <section aria-label="Analytics choice" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-box bg-deep p-5 text-white shadow-2xl">
      <p>May we count visits with Google Analytics? Google sees the general area of the site you are in, never the page you read or what you search for.</p>
      <div className="mt-4 grid grid-cols-2 gap-3"><button type="button" onClick={() => pick("no")} className="btn btn-sm bg-white text-ink">No thanks</button><button type="button" onClick={() => pick("yes")} className="btn btn-sm bg-white text-ink">Allow</button></div>
    </section>
  );
}
export const ConsentLink = () => <button type="button" className="inline-flex min-h-9 cursor-pointer items-center hover:underline" onClick={() => dispatchEvent(new Event("consent:open"))}>Analytics choice</button>;
