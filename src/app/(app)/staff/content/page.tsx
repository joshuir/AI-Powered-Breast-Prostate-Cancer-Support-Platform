import Link from "next/link";
import { redirect } from "next/navigation";
import { hideContent, reviewContent } from "@/app/cms-actions";
import { ContentTabs } from "@/components/content-tabs";
import { Empty } from "@/components/care";
import { Pager } from "@/components/pager";
import { day } from "@/components/ui";
import { requireUser } from "@/server/auth/current";
import { CMS_KINDS, isKind, listItems, type CmsKind } from "@/server/cms";
import { can } from "@/server/permissions";

export const metadata = { title: "Medical content" };
const NEW: Record<CmsKind, string> = { article: "Add a page", topic: "Add a guide", term: "Add a word", faq: "Add a question", source: "Add a source" }, SIZE = 25;
const INTRO: Record<CmsKind, string> = { article: "The 30 cancer types and the explainers. Read each page and its sources before approving it. Approval shows your name on the page and lets search engines list it after launch.", topic: "The deeper guides in the breast and prostate centres. They follow the same review.", term: "Medical words in plain language.", faq: "Questions on the home page.", source: "The guidelines and health organisations our pages rely on." };
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; q?: string; show?: string; page?: string }> }) {
  const { user } = await requireUser(), edit = can(user.role, "content.edit"), approve = can(user.role, "content.review");
  if (!edit && !approve) redirect("/staff");
  const sp = await searchParams, kind: CmsKind = sp.kind && isKind(sp.kind) ? sp.kind : "article", q = (sp.q ?? "").trim().slice(0, 80), show = sp.show ?? "";
  const reviewed = kind === "article" || kind === "topic", all = await listItems(kind);
  const found = all.filter((i) => (!q || `${i.title} ${i.note}`.toLowerCase().includes(q.toLowerCase())) && (show !== "waiting" || i.review !== "APPROVED") && (show !== "hidden" || i.hidden) && (show !== "edited" || i.edited));
  const pages = Math.max(1, Math.ceil(found.length / SIZE)), page = Math.min(pages, Math.max(1, Number(sp.page) || 1)), rows = found.slice((page - 1) * SIZE, page * SIZE);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Medical content</h1><p className="mt-1 max-w-[62ch] text-soft">{INTRO[kind]}</p></div>{edit && <Link href={`/staff/content/${kind}/new`} className="btn btn-main">{NEW[kind]}</Link>}</div>
      <ContentTabs on={kind} edit={edit} />
      <form className="grid gap-3 rounded-box bg-paper p-5 sm:grid-cols-[1fr_220px_auto] sm:items-end sm:p-6" action="/staff/content"><input type="hidden" name="kind" value={kind} />
        <div><label htmlFor="cq" className="mb-1.5 block font-semibold">Find in {CMS_KINDS[kind].toLowerCase()}</label><input id="cq" name="q" defaultValue={q} className="input" /></div>
        <div><label htmlFor="cs" className="mb-1.5 block font-semibold">Show</label><select id="cs" name="show" defaultValue={show} className="input"><option value="">Everything</option>{reviewed && <option value="waiting">Waiting for review</option>}<option value="edited">Edited by staff</option>{kind !== "source" && <option value="hidden">Hidden</option>}</select></div>
        <button className="btn btn-line">Show</button></form>
      <p className="text-[15px] text-soft" role="status">{found.length} of {all.length}{reviewed ? `. ${all.filter((i) => i.review === "APPROVED").length} approved` : ""}</p>
      {!rows.length ? <Empty>Nothing matches. Try other words.</Empty> : <ul className="rounded-box bg-paper px-5 sm:px-8 [&>li:first-child]:border-t-0">{rows.map((i) => (
        <li key={i.ref} className="flex flex-wrap items-start justify-between gap-3 border-t border-line py-4">
          <div className="min-w-0 flex-1 basis-[260px]"><Link className="link font-semibold" href={edit ? `/staff/content/${kind}/${encodeURIComponent(i.ref)}` : i.url ?? "#"}>{i.title}</Link>{i.hidden && <span className="tag ml-2 bg-mist text-soft">Hidden</span>}
            <span className="line-clamp-2 text-[15px] text-soft">{i.note}</span>{reviewed && <span className="block text-[15px] text-soft">{i.review === "APPROVED" ? `Approved${i.reviewer ? ` by ${i.reviewer}` : ""}${i.reviewedAt ? `, ${day(i.reviewedAt)}` : ""}` : i.review === "OUTDATED" ? "Needs another review" : "Waiting for review"}</span>}</div>
          <div className="flex flex-wrap gap-2">{i.url && !i.hidden && <Link href={i.url} className="btn btn-line btn-sm" target={kind === "source" ? "_blank" : undefined} rel={kind === "source" ? "noopener noreferrer" : undefined}>View<span className="sr-only"> {i.title}</span></Link>}
            {reviewed && approve && <form action={reviewContent}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="ref" value={i.ref} /><button name="do" value={i.review === "APPROVED" ? "outdate" : "approve"} className="btn btn-line btn-sm">{i.review === "APPROVED" ? "Ask for another review" : "Approve"}<span className="sr-only"> {i.title}</span></button></form>}
            {edit && kind !== "source" && <form action={hideContent}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="ref" value={i.ref} /><button name="do" value={i.hidden ? "show" : "hide"} className="btn btn-line btn-sm">{i.hidden ? "Show" : "Hide"}<span className="sr-only"> {i.title}</span></button></form>}</div>
        </li>))}</ul>}
      <Pager page={page} pages={pages} href={(n) => `/staff/content?${new URLSearchParams({ kind, ...(q ? { q } : {}), ...(show ? { show } : {}), page: String(n) })}`} />
    </div>
  );
}
