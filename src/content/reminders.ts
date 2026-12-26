/** How long before an appointment people can be reminded, in minutes. */
export const REMINDER_TIMES = [[10080, "1 week"], [2880, "2 days"], [1440, "24 hours"], [180, "3 hours"], [60, "1 hour"], [15, "15 minutes"]] as const;
export const REMINDER_DEFAULT = { minutes: [1440, 60], inApp: true, email: true };
export type ReminderPrefs = { minutes: number[]; inApp: boolean; email: boolean };
export const leadLabel = (m: number) => REMINDER_TIMES.find(([v]) => v === m)?.[1] ?? `${m} minutes`;
/** "24 hours and 1 hour" */
export function leadList(minutes: number[]) {
  const l = [...minutes].sort((a, b) => b - a).map(leadLabel);
  return l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0] ?? "";
}
