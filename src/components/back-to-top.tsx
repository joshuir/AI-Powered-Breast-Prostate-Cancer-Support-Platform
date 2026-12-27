"use client";
import { useEffect, useState } from "react";
import { ArrowUp } from "@phosphor-icons/react";

/** Appears after about one screen of scrolling. Moves keyboard focus to the start of the page as well as the view. */
export function BackToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const look = () => setOn(scrollY > Math.max(500, innerHeight * 0.8));
    look();
    addEventListener("scroll", look, { passive: true }); addEventListener("resize", look);
    return () => { removeEventListener("scroll", look); removeEventListener("resize", look); };
  }, []);
  const up = () => {
    document.getElementById("main")?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <button type="button" onClick={up} inert={!on} aria-label="Back to top" data-on={on} className="fixed bottom-[calc(1rem+var(--lift,0px)+env(safe-area-inset-bottom))] right-4 z-20 grid size-12 cursor-pointer place-items-center rounded-full bg-brand text-white shadow-[0_6px_20px_rgba(10,13,20,.28)] ring-2 ring-white transition-[opacity,translate,background-color] duration-200 ease-out hover:bg-deep data-[on=false]:pointer-events-none data-[on=false]:translate-y-3 data-[on=false]:opacity-0 motion-reduce:transition-none sm:bottom-[calc(1.5rem+var(--lift,0px))] sm:right-6 print:hidden">
      <ArrowUp weight="bold" className="size-5" aria-hidden />
    </button>
  );
}
