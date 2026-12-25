import { requireUser } from "@/server/auth/current";
export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  await requireUser("records.view_assigned");
  return children;
}
