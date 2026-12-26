import "server-only";
/** Calendar dates for the schedule. Accra is UTC all year, so days start at midnight UTC. Weeks start on Monday. */
export const DAY = 86_400_000;
export type View = "day" | "week" | "month";
export const key = (d: Date) => d.toISOString().slice(0, 10);
export const add = (d: Date, n: number) => new Date(+d + n * DAY);
export function range(view: View, d: Date): Date[] {
  if (view === "day") return [d];
  const monday = (x: Date) => add(x, -((x.getUTCDay() + 6) % 7));
  if (view === "week") return Array.from({ length: 7 }, (_, i) => add(monday(d), i));
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  const start = monday(first), weeks = Math.ceil((+last - +start + DAY) / (7 * DAY));
  return Array.from({ length: weeks * 7 }, (_, i) => add(start, i));
}
/** The date to show after pressing the back or forward button. A month step from 31 January lands in February. */
export function shift(view: View, d: Date, by: 1 | -1) {
  if (view !== "month") return add(d, by * (view === "week" ? 7 : 1));
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1));
}
export function parseDay(s: string | undefined) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") ? new Date(`${s}T00:00:00Z`) : null, year = d?.getUTCFullYear() ?? 0;
  return d && !isNaN(+d) && year > 2000 && year < 2100 ? d : new Date(Math.floor(Date.now() / DAY) * DAY);
}
