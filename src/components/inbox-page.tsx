import Link from "next/link";
import { ChatsCircle } from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { Empty } from "@/components/care";
import { Thread } from "@/components/messages";
import { day, dayTime } from "@/components/ui";
import type { User } from "@/server/auth/service";
import { attachable, inbox, thread } from "@/server/messages";
import { photosOf } from "@/server/photos";
import { canOpenRecord } from "@/server/records";

/** Messages for either side. On a phone, the list and the conversation are separate screens. */
export async function InboxPage({ user, open, base }: { user: User; open?: string; base: string }) {
  const people = await inbox(user), staff = user.role !== "PATIENT", who = people.find((p) => p.id === open) ?? null;
  const [t, photos] = await Promise.all([who ? thread(user, who.id) : null, photosOf(people.map((p) => p.id))]);
  const docs = who && t?.canWrite && (!staff || (await canOpenRecord(user, who.id))) ? await attachable(staff ? who.id : user.id) : [];
  return (
    <div className="space-y-6"><div className={who ? "hidden lg:block" : ""}><h1>Messages</h1><p className="mt-1 max-w-[62ch] text-soft">{staff ? "Private messages with patients in your care." : "Private messages with your care team. Replies can take a few days."} Not for emergencies: call <a className="link" href="tel:112">112</a>.</p></div>
      {people.length ? <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav aria-label="Conversations" className={`${who ? "hidden lg:block" : ""} self-start rounded-box bg-paper p-2`}><ul>{people.map((p) => <li key={p.id}><Link href={`${base}?with=${p.id}`} aria-current={p.id === open ? "page" : undefined} className={`flex min-h-16 items-center gap-3 rounded-ctl px-3 py-2 hover:bg-mist ${p.id === open ? "bg-mist" : ""}`}><Avatar name={p.name} src={photos.get(p.id)} size="sm" /><span className="min-w-0 flex-1"><strong className="block truncate">{p.name}</strong><span className="block truncate text-[14px] text-soft">{p.lastAt ? dayTime(p.lastAt) : p.role}</span></span>{p.unread > 0 && p.id !== open && <span className="tag bg-brand text-white">{p.unread}<span className="sr-only"> new</span></span>}</Link></li>)}</ul></nav>
        {who && t ? <Thread key={who.id} other={who.id} name={who.name} first={t.lines} canWrite={t.canWrite} staff={staff} docs={docs.map((d) => ({ id: d.id, label: `${d.kind}${d.bodyPart ? `, ${d.bodyPart}` : ""}, ${day(d.createdAt)}` }))} /> : <div className="hidden min-h-[40vh] place-items-center rounded-box bg-paper p-8 text-center text-soft lg:grid"><p><ChatsCircle weight="duotone" className="mx-auto mb-3 size-10 text-brand" aria-hidden />Choose a conversation</p></div>}
      </div> : <section className="rounded-box bg-paper p-6 sm:p-8"><Empty>{staff ? "Patients appear here when they are assigned to you or book a visit with you." : <>You can write to a clinician once you <Link className="link" href="/specialists">book a visit</Link> with them, or when one is assigned to you.</>}</Empty></section>}
    </div>
  );
}
