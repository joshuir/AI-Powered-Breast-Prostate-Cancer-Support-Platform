import { notFound } from "next/navigation";
import { box } from "@/components/care";
import { dayTime } from "@/components/ui";
import { VisitRoom } from "@/components/visit-room";
import { dataOpen } from "@/db";
import { requireUser } from "@/server/auth/current";
import { iceServers, visitFor } from "@/server/visits";
export const metadata = { title: "Video visit" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser(), id = (await params).id;
  const v = dataOpen && /^[0-9a-f-]{36}$/.test(id) ? await visitFor(user, id) : null;
  if (!v) notFound();
  const back = v.lead ? "/clinic/appointments" : "/account/appointments";
  return <div className="space-y-6"><div><h1>Video visit</h1><p className="mt-1 text-soft">With {v.other}, {dayTime(v.a.startsAt)} Accra time</p></div>
    {v.open ? <VisitRoom id={id} other={v.other} lead={v.lead} ice={iceServers()} back={back} link={v.a.videoLink} record={v.lead ? `/clinic/patients/${v.otherId}` : undefined} /> : <section className={box}><h2 className="text-xl">{v.a.status !== "CONFIRMED" ? "This visit is not going ahead" : Date.now() < +v.a.startsAt ? "It is not time yet" : "This visit has ended"}</h2><p className="mt-2">{v.a.status === "CONFIRMED" && Date.now() < +v.a.startsAt ? "The room opens 15 minutes before the visit. Come back then." : "You can book another visit at any time."}</p><a href={back} className="btn btn-line mt-5">Back to appointments</a></section>}</div>;
}
