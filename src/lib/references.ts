import type { Ref, Report, Study } from "@/server/evidence";

/** Reference lists people can use in their own work. */
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
export const studiesOf = (r: Report): Study[] => [...r.guidelines, ...r.reviews, ...r.trialsDone, ...r.africa, ...r.newest];
export const pagesOf = (r: Report): Ref[] => [...new Map([...r.background.flatMap((b) => b.refs), ...(r.stats ? r.statRefs : [])].map((x) => [x.key, x])).values()];
export const vancouver = (s: Study) => `${s.allAuthors.length > 6 ? `${s.allAuthors.slice(0, 6).join(", ")}, et al` : s.allAuthors.join(", ")}. ${s.title}${/[?!]$/.test(s.title) ? "" : "."} ${s.journal}. ${s.year}${s.volume ? `;${s.volume}` : ""}${s.pages ? `:${s.pages}` : ""}.${s.doi ? ` doi: ${s.doi}` : ` PMID: ${s.id}`}`;
export const pageRef = (r: Ref) => `${r.by}. ${r.title}.${r.published ? ` ${r.published}.` : ""} Read ${day(r.read)}. ${r.url}`;
export const ris = (l: Study[]) => l.map((s) => ["TY  - JOUR", ...s.allAuthors.map((a) => `AU  - ${a}`), `TI  - ${s.title}`, `JO  - ${s.journal}`, `PY  - ${s.year}`, s.volume && `VL  - ${s.volume}`, s.pages && `SP  - ${s.pages}`, s.doi && `DO  - ${s.doi}`, `AN  - ${s.id}`, `UR  - ${s.url}`, "ER  - "].filter(Boolean).join("\r\n")).join("\r\n\r\n");
const esc = (t: string) => t.replace(/[{}\\]/g, "").replace(/([&%$#_])/g, "\\$1");
export const bibtex = (l: Study[]) => l.map((s) => `@article{pmid${s.id},\n${[["author", s.allAuthors.join(" and ")], ["title", `{${esc(s.title)}}`], ["journal", esc(s.journal)], ["year", s.year], ["volume", s.volume], ["pages", s.pages], ["doi", s.doi], ["url", s.url]].filter(([, v]) => v).map(([k, v]) => `  ${k} = {${k === "author" ? esc(v) : v}}`).join(",\n")}\n}`).join("\n\n");
export function save(name: string, text: string, type = "text/plain") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
