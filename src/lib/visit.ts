/** Video visits open 15 minutes early and close an hour after the booked end. Demo visits are always open, so they can be tried. */
export const visitOpen = (a: { startsAt: Date; endsAt: Date; status: string; demo?: boolean }) => a.status === "CONFIRMED" && (a.demo || (Date.now() > +a.startsAt - 15 * 60_000 && Date.now() < +a.endsAt + 60 * 60_000));
export const isDemoId = (id: string) => id.startsWith("d0000000-0000-4000-8000-");
