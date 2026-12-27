import Link from "next/link";
export function Pager({ page, pages, path = "", href = (n) => `${path}?page=${n}` }: { page: number; pages: number; path?: string; href?: (n: number) => string }) {
  if (pages < 2) return null;
  return <nav aria-label="Pages" className="flex items-center gap-4">{page > 1 && <Link className="btn btn-line btn-sm" href={href(page - 1)}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="btn btn-line btn-sm" href={href(page + 1)}>Next</Link>}</nav>;
}
