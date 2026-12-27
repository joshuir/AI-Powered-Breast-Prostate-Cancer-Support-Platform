"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BellRinging, X } from "@phosphor-icons/react";
import { checkReminders } from "@/app/care-actions";

type Item = { id: string; title: string; body: string; url: string | null };
/** While a signed-in page is open, delivers reminders within a minute and shows new notifications as they arrive. */
export function ReminderWatch({ since }: { since: string }) {
  const [items, setItems] = useState<Item[]>([]), from = useRef(since), seen = useRef(new Set<string>()), router = useRouter();
  useEffect(() => {
    let stop = false;
    const ask = async () => {
      if (document.hidden) return;
      const r = await checkReminders(from.current).catch(() => null); // offline: try again next time
      const fresh = r?.fresh.filter((n) => !seen.current.has(n.id)) ?? [];
      const here = location.pathname + location.search; // no notice about the page they are already on
      if (stop || !fresh.length) return;
      fresh.forEach((n) => seen.current.add(n.id));
      setItems((old) => [...fresh.filter((n) => !n.url || (n.url !== here && n.url !== location.pathname)), ...old].slice(0, 3));
      router.refresh(); // brings the unread count and the lists up to date
    };
    const first = setTimeout(ask, 600), every = setInterval(ask, 60_000);
    document.addEventListener("visibilitychange", ask);
    return () => { stop = true; clearTimeout(first); clearInterval(every); document.removeEventListener("visibilitychange", ask); };
  }, [router]);
  // They leave after a while so they never sit in the way. Each one stays on the Notifications page.
  useEffect(() => { if (!items.length) return; const t = setTimeout(() => setItems([]), 15_000); return () => clearTimeout(t); }, [items]);
  const close = (id: string) => setItems((l) => l.filter((n) => n.id !== id));
  return (
    <div role="status" aria-label="New notifications" className="pointer-events-none fixed inset-x-4 bottom-20 z-40 grid max-w-sm gap-3 sm:bottom-6 sm:left-6 sm:right-auto">
      {items.map((n) => <div key={n.id} className="enter pointer-events-auto flex gap-3 rounded-box bg-deep p-4 text-white shadow-2xl">
        <BellRinging weight="duotone" className="mt-0.5 size-6 shrink-0 text-sky" aria-hidden />
        <div className="min-w-0 flex-1 text-[15px]"><strong className="block">{n.title}</strong><p className="text-white/80">{n.body}</p>{n.url && <Link href={n.url} onClick={() => close(n.id)} className="inline-flex min-h-11 items-center font-semibold text-sky underline underline-offset-4">Open</Link>}</div>
        <button type="button" aria-label={`Close: ${n.title}`} onClick={() => close(n.id)} className="grid size-11 shrink-0 cursor-pointer place-items-center self-start rounded-full hover:bg-white/10"><X className="size-5" aria-hidden /></button>
      </div>)}
    </div>
  );
}
