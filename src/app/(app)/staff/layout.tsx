import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/current";
import { isStaff } from "@/server/permissions";
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  if (!isStaff(user.role)) redirect("/account");
  return children;
}
