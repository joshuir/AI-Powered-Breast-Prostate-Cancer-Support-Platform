/** Slices of one scan are separate files. Lists show them as one item, with every slice inside `slices`. */
export function groupScans<T extends { id: string; mime: string; kind: string; bodyPart: string; studyDate: string | null; name: string; uploadedBy: string; size: number; reviews: unknown[] }>(docs: T[]): (T & { slices: T[] })[] {
  const out: (T & { slices: T[] })[] = [], seen = new Map<string, T & { slices: T[] }>();
  for (const d of docs) {
    const key = [d.kind, d.bodyPart, d.studyDate, d.uploadedBy].join("|"), group = d.mime === "application/dicom" ? seen.get(key) : undefined;
    if (group) { group.slices.push(d); group.reviews = [...group.reviews, ...d.reviews]; continue; }
    const item = { ...d, reviews: [...d.reviews], slices: [d] }; out.push(item); if (d.mime === "application/dicom") seen.set(key, item);
  }
  for (const g of out) if (g.slices.length > 1) { g.slices.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })); g.id = (g.slices.find((x) => x.reviews.length) ?? g.slices[0]).id; }
  return out;
}
