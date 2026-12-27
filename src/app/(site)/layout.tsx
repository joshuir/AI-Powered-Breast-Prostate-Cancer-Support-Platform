import Link from "next/link";
import { headers } from "next/headers";
import { BRAND } from "@/content/brand";
import { Logo } from "@/components/ui";
import { Consent, ConsentLink, Menu, Nav } from "@/components/chrome";
import { QuickSearch } from "@/components/search";
import { current } from "@/server/auth/current";
import { isClinician, isStaff } from "@/server/permissions";
import { getSpecialties } from "@/server/content";
import { settings } from "@/server/cms";
import { AssistantButton } from "@/components/assistant";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, specs, h, site] = await Promise.all([current(), getSpecialties(), headers(), settings()]);
  const mine = s ? (isClinician(s.user.role) ? "/clinic" : isStaff(s.user.role) ? "/staff" : "/account") : null, ga = process.env.GA_ID || undefined;
  const links: [string, string][] = [["Cancer types", "/knowledge"], ["Dictionary", "/dictionary"], ["Symptom check", "/assessment"], ["Specialists", "/specialists"], ["Hospitals", "/hospitals"], ["Research", "/research"], ["Ask", "/assistant"]];
  const foot: [string, [string, string][]][] = [
    ["Health information", [["Knowledge Centre", "/knowledge"], ["Cancer dictionary", "/dictionary"], ...specs.map((x): [string, string] => [x.centreName, `/${x.slug}`]), ["All resources", "/resources"], ["Research reports", "/research"], ["Search", "/search"]]],
    ["Care", [["Symptom check", "/assessment"], ["Ask about cancer", "/assistant"], ["Find a specialist", "/specialists"], ["Find a hospital", "/hospitals"], ["My account", "/account"]]],
    ["Platform", [["About", "/about"], ["How AI assessment works", "/how-it-works"], ["For professionals", "/professionals"], ["Contact", "/contact"]]],
    ["Your protection", [["Clinical safety", "/safety"], ["Privacy", "/privacy"], ["Terms", "/terms"]]],
  ];
  return (
    <>
      <p className="bg-sky px-4 py-2 text-center text-[15px] font-semibold">Test version. Do not enter real medical details.</p>
      {site.announcement && <p role="status" className="bg-deep px-4 py-2.5 text-center text-[15px] font-semibold text-white">{site.announcement}</p>}
      <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur">
        <div className="wrap flex h-[72px] items-center justify-between gap-4">
          <Logo /><Nav links={links} />
          <div className="flex items-center gap-1.5"><QuickSearch />
            <div className="hidden gap-2 whitespace-nowrap xl:flex">{mine ? <Link href={mine} className="btn btn-main btn-sm">My account</Link> : <><Link href="/sign-in" className="btn btn-line btn-sm">Sign in</Link><Link href="/register" className="btn btn-main btn-sm">Create an account</Link></>}</div>
            <Menu links={links} signedIn={mine} /></div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      <footer className="bg-deep text-white">
        <div className="wrap grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div><Logo light /><p className="mt-4 max-w-[34ch] text-white/80">In an emergency in Ghana, call <a href={`tel:${BRAND.emergency}`} className="font-semibold text-sky underline underline-offset-4">{BRAND.emergency}</a>. Do not wait for an online reply.</p></div>
          {foot.map(([t, ls]) => <nav key={t} aria-label={t}><h2 className="font-sans text-[15px] font-semibold tracking-normal text-white/70">{t}</h2><ul className="mt-3 space-y-1">{ls.map(([a, b]) => <li key={b}><Link href={b} className="inline-flex min-h-9 items-center hover:underline">{a}</Link></li>)}{t === "Your protection" && ga && <li><ConsentLink /></li>}</ul></nav>)}
        </div>
        <p className="wrap border-t border-white/15 py-6 text-[15px] text-white/70">For general information. It does not replace advice from a qualified doctor.</p>
      </footer>
      <AssistantButton patient={s?.stage === "READY" && s.user.role === "PATIENT"} />
      <Consent gaId={ga} nonce={h.get("x-nonce") ?? undefined} />
    </>
  );
}
