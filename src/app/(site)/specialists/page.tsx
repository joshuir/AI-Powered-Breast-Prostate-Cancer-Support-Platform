import Link from "next/link";
import { ArrowRight, MapPin, Stethoscope, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { accountsOpen } from "@/db";
import { Avatar } from "@/components/avatar";
import { photosOf } from "@/server/photos";
import { current } from "@/server/auth/current";
import { PageHead } from "@/components/ui";
import { CANCERS } from "@/content/cancers";
import { directory, nextOpen } from "@/server/booking";
export const dynamic = "force-dynamic";
export const metadata = { title: "Find a cancer specialist", description: "Verified cancer specialists you can book online or in person.", alternates: { canonical: "/specialists" } };
const NAME = new Map(CANCERS.map((c) => [c.slug, c.name]));

export default async function Page({ searchParams }: { searchParams: Promise<{ cancer?: string; mode?: string }> }) {
  const { cancer = "", mode = "" } = await searchParams;
  const s = await current(), all = await directory(s?.user.demo);
  const list = all.filter((d) => (!cancer || d.cancers.includes(cancer)) && (mode !== "virtual" || d.virtual) && (mode !== "in-person" || d.inPerson));
  const [next, photos] = await Promise.all([nextOpen(list.map((d) => d.id)), photosOf(list.map((d) => d.id))]);
  const used = CANCERS.filter((c) => all.some((d) => d.cancers.includes(c.slug)));
  return (<>
    <PageHead title="Find a specialist" crumbs={[["Home", "/"]]}>Every specialist here has a professional registration confirmed by our clinical team. Book online video or in-person appointments.</PageHead>
    <section className="wrap pb-24">
      {all.length > 0 && <form className="mb-8 grid gap-4 rounded-box bg-mist p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block"><span className="mb-1.5 block font-semibold">Cancer type</span><select name="cancer" defaultValue={cancer} className="input"><option value="">All types</option>{used.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="block"><span className="mb-1.5 block font-semibold">Appointment</span><select name="mode" defaultValue={mode} className="input"><option value="">Online or in person</option><option value="virtual">Online video</option><option value="in-person">In person</option></select></label>
        <button className="btn btn-main">Show specialists</button>
      </form>}
      {list.length ? <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{list.map((d) => <li key={d.id}><Link href={`/specialists/${d.id}`} className="group flex h-full flex-col rounded-box border-[1.5px] border-line bg-paper p-6 transition-colors hover:border-deep">
        <div className="flex items-center gap-4"><Avatar name={d.name} src={photos.get(d.id)} /><span><strong className="block text-lg">{d.title} {d.name}</strong><span className="text-soft">{d.profession}{d.experienceYears ? ` · ${d.experienceYears} years` : ""}</span>{d.qualifications && <span className="block text-[14px] text-soft">{d.qualifications}</span>}</span></div>
        <p className="mt-4 line-clamp-3 text-[15px] text-soft">{d.bio}</p>
        <p className="mt-4 flex flex-wrap gap-1.5">{d.cancers.slice(0, 4).map((c) => <span key={c} className="tag bg-mist text-ink">{NAME.get(c) ?? c}</span>)}{d.cancers.length > 4 && <span className="tag bg-mist text-soft">+{d.cancers.length - 4}</span>}</p>
        <p className="mt-4 rounded-ctl bg-mist px-3 py-2 text-[15px]">{next.get(d.id) ? <><strong>Next available:</strong> {new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" }).format(new Date(next.get(d.id)!.start))}</> : "No open times in the next two weeks"}</p>
        <p className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-5 text-[15px]">{d.virtual && <span className="flex items-center gap-1.5"><VideoCamera weight="duotone" className="size-5 text-brand" aria-hidden />Online</span>}{d.inPerson && <span className="flex items-center gap-1.5"><MapPin weight="duotone" className="size-5 text-brand" aria-hidden />{d.location || "In person"}</span>}<ArrowRight className="arrow ml-auto size-5" aria-hidden /></p>
      </Link></li>)}</ul>
      : <div className="grid gap-5 rounded-box border-[1.5px] border-dashed border-line p-8 sm:grid-cols-[auto_1fr] sm:p-10"><Stethoscope weight="duotone" className="size-12 text-brand" aria-hidden /><div><h2 className="text-2xl">{all.length ? "No specialists match those choices" : "Specialists are joining"}</h2><p className="mt-2 max-w-[60ch] text-soft">{all.length ? "Try another cancer type or appointment type." : accountsOpen ? "No specialist profiles are published yet. Clinicians publish their profile once our team confirms their registration." : "Booking opens when this test version is connected to its database."}</p><div className="mt-5 flex flex-wrap gap-3">{all.length ? <Link href="/specialists" className="btn btn-line">Show all specialists</Link> : <Link href="/assessment" className="btn btn-main">Check your symptoms</Link>}<Link href="/professionals" className="btn btn-line">Are you a clinician?</Link></div></div></div>}
    </section>
  </>);
}
