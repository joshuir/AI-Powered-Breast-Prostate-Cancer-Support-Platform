import Link from "next/link";
const T: [string, string, string][] = [["article", "Encyclopaedia", "/staff/content"], ["topic", "Breast and prostate", "/staff/content?kind=topic"], ["term", "Dictionary", "/staff/content?kind=term"], ["faq", "Questions", "/staff/content?kind=faq"], ["source", "Sources", "/staff/content?kind=source"], ["website", "Website words", "/staff/content/website"], ["freshness", "Up to date?", "/staff/content/freshness"]];
export function ContentTabs({ on, edit }: { on: string; edit: boolean }) {
  return <nav aria-label="Content" className="-mx-1 flex flex-wrap gap-2 px-1">{T.filter(([k]) => edit || k !== "website").map(([k, t, h]) => <Link key={k} href={h} aria-current={k === on ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold ${k === on ? "bg-deep text-white" : "bg-paper hover:bg-line"}`}>{t}</Link>)}</nav>;
}
