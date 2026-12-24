import Link from "next/link";
import { ArrowRight, FirstAid, Robot, Stethoscope } from "@phosphor-icons/react/dist/ssr";
import { BRAND } from "@/content/brand";

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex min-h-11 items-center gap-2.5 font-head text-[1.35rem] font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden><rect width="32" height="32" rx="9" fill={light ? "#1450d2" : "#0a0d14"} /><path d="M7 22a9 9 0 0 1 18 0" fill="none" stroke="#8db8ff" strokeWidth="3.2" strokeLinecap="round" /><circle cx="16" cy="19.5" r="3.2" fill="#fff" /></svg>
      {BRAND.name}
    </Link>
  );
}
/** The platform's two voices. AI writing is always dashed and labelled. A clinician's is always solid and named. */
export const AiTag = () => <span className="tag bg-mist text-brand"><Robot weight="duotone" className="size-4" aria-hidden />Written by AI</span>;
export const DoctorTag = ({ children = "Written by a doctor" }: { children?: React.ReactNode }) => <span className="tag bg-deep text-white"><Stethoscope weight="duotone" className="size-4 text-sky" aria-hidden />{children}</span>;
export const AiBox = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`rounded-2xl border-[1.5px] border-dashed border-brand/45 bg-paper p-5 ${className}`}>{children}</div>;
export const DoctorBox = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`rounded-2xl border-[1.5px] border-deep bg-paper p-5 ${className}`}>{children}</div>;

export function RowLink({ href, title, text }: { href: string; title: string; text?: string }) {
  return (
    <li><Link href={href} className="row group">
      <span><span className="block font-semibold">{title}</span>{text && <span className="block text-[15px] text-soft">{text}</span>}</span>
      <ArrowRight className="arrow size-5 shrink-0" style={{ color: "var(--accent)" }} aria-hidden />
    </Link></li>
  );
}
export function Urgent({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 rounded-box bg-alert-tint p-5 sm:p-6">
      <FirstAid weight="fill" className="mt-0.5 size-6 shrink-0 text-alert" aria-hidden />
      <div><h2 className="font-head text-lg text-alert">{title}</h2><div className="mt-1">{children}</div></div>
    </div>
  );
}
export function PageHead({ title, children, crumbs }: { title: string; children?: React.ReactNode; crumbs?: [string, string][] }) {
  return (
    <header className="wrap pb-10 pt-10 sm:pt-16">
      {crumbs && <Crumbs items={crumbs} here={title} />}
      <h1 className="max-w-[18ch]">{title}</h1>
      {children && <p className="mt-5 max-w-[56ch] text-xl text-soft">{children}</p>}
    </header>
  );
}
export function Crumbs({ items, here }: { items: [string, string][]; here: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6 text-[15px] text-soft"><ol className="flex flex-wrap items-center gap-x-2">
      {items.map(([t, h]) => <li key={h} className="flex items-center gap-2"><Link href={h} className="inline-flex min-h-8 items-center hover:text-ink hover:underline">{t}</Link><span aria-hidden>/</span></li>)}
      <li aria-current="page" className="text-ink">{here}</li>
    </ol></nav>
  );
}
export const Prose = ({ children }: { children: React.ReactNode }) => <div className="wrap max-w-[1200px] pb-24"><div className="max-w-[68ch] space-y-5 [&_h2]:pt-8 [&_h2]:text-[1.65rem] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div></div>;
/** Structured data for search engines. `<` is escaped so content can never close the script tag. */
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />;
export const abs = (p: string) => `${process.env.APP_URL}${p}`;
export const day = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(d);
export const dayTime = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(d);
