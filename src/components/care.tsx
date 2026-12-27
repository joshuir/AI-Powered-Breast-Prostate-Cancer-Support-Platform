import Link from "next/link";
import { ArrowRight, MapPin, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { URGENCY, type Urgency } from "@/content/assessment";
import { dayTime } from "./ui";
import { isDemoId, visitOpen } from "@/lib/visit";

export const box = "rounded-box bg-paper p-6 sm:p-8";
const UT: Record<Urgency, string> = { EMERGENCY: "bg-alert text-white", URGENT: "bg-deep text-white", SOON: "bg-brand text-white", ROUTINE: "bg-mist text-ink" };
export const UrgencyTag = ({ u }: { u: Urgency }) => <span className={`tag ${UT[u]}`}>{URGENCY[u].label}</span>;
const ST: Record<string, [string, string]> = { CONFIRMED: ["Confirmed", "bg-sky text-ink"], CANCELLED: ["Cancelled", "bg-mist text-soft"], COMPLETED: ["Completed", "bg-mist text-ink"], MISSED: ["Missed", "bg-alert-tint text-alert"] };
export const StatusTag = ({ s }: { s: string }) => <span className={`tag ${ST[s]?.[1] ?? "bg-mist"}`}>{ST[s]?.[0] ?? s}</span>;

export function Stat({ label, value, href }: { label: string; value: React.ReactNode; href?: string }) {
  const inner = <><span className="block text-[15px] text-soft">{label}</span><span className="mt-1 block font-head text-[1.7rem] font-semibold leading-tight">{value}</span></>;
  return href ? <Link href={href} className="group block rounded-box bg-paper p-5 hover:ring-[1.5px] hover:ring-ink">{inner}</Link> : <div className="rounded-box bg-paper p-5">{inner}</div>;
}

export function ApptLine({ a, who, href, staff }: { a: { id: string; practitionerId: string; startsAt: Date; endsAt: Date; mode: string; status: string; location: string; videoLink: string }; who: string; href?: string; staff?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <strong className="block">{dayTime(a.startsAt)} <span className="font-normal text-soft">Accra time</span></strong>
        <span className="flex gap-1.5 text-[15px] text-soft">{a.mode === "VIRTUAL" ? <VideoCamera className="mt-1 size-4 shrink-0" aria-hidden /> : <MapPin className="mt-1 size-4 shrink-0" aria-hidden />}<span>{a.mode === "VIRTUAL" ? "Online" : "In person"} with {who}{a.mode === "IN_PERSON" && a.location ? `, ${a.location}` : ""}</span></span>
        {a.mode === "VIRTUAL" && a.status === "CONFIRMED" && (<span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">{/* A full page load, because the camera is allowed only on the visit page */}{visitOpen({ ...a, demo: isDemoId(a.practitionerId) }) ? <a href={`/visit/${a.id}`} className="btn btn-main btn-sm"><VideoCamera weight="fill" className="size-4" aria-hidden />Join the video visit</a> : <span className="text-soft">The video room opens here 15 minutes before.</span>}{a.videoLink && <a href={a.videoLink} target="_blank" rel="noopener noreferrer" className="link">{staff ? "Your other link" : "Other video link"}<span className="sr-only"> (opens in a new tab)</span></a>}</span>)}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3"><StatusTag s={a.status} />{href && <Link href={href} aria-label={`Open ${who}`} className="-my-2 grid size-11 place-items-center rounded-full hover:bg-mist"><ArrowRight className="size-5" aria-hidden /></Link>}</div>
    </div>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-ctl bg-mist px-4 py-3 text-soft">{children}</p>;
export const bytes = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
