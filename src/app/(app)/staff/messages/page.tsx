import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { handleMessage } from "@/app/actions";
import { dayTime } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Messages" };
export default async function Page() {
  await requireUser("messages.handle");
  const rows = await db.select().from(contactMessages).where(isNull(contactMessages.handledAt)).orderBy(asc(contactMessages.createdAt)).limit(100);
  return <div className="space-y-6"><h1>Messages</h1>{rows.length ? <ul className="space-y-3">{rows.map((m) => <li key={m.id} className="rounded-box bg-paper p-5 sm:p-8"><h2 className="text-xl">{m.topic}</h2><p className="mt-1 text-[15px] text-soft">{m.name}, <a className="link" href={`mailto:${m.email}`}>{m.email}</a>, {dayTime(m.createdAt)}</p><p className="mt-4 whitespace-pre-wrap break-words">{m.message}</p><form action={handleMessage} className="mt-5"><input type="hidden" name="id" value={m.id} /><button className="btn btn-line btn-sm">Mark as answered</button></form></li>)}</ul> : <p className="rounded-box bg-paper p-6">No messages are waiting.</p>}</div>;
}
