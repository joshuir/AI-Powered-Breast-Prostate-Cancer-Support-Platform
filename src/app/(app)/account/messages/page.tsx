import { redirect } from "next/navigation";
import { InboxPage } from "@/components/inbox-page";
import { requireUser } from "@/server/auth/current";
export const metadata = { title: "Messages" };
export default async function Page({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const { user } = await requireUser();
  if (user.role !== "PATIENT") redirect("/account");
  return <InboxPage user={user} open={(await searchParams).with} base="/account/messages" />;
}
