/**
 * Pagination helpers shared by server-paginated tables and lists.
 * Page numbers are 1-based and always come from validated URL search params.
 */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;

export type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export function buildPageMeta(page: number, pageSize: number, total: number): PageMeta {
  const safeSize = Math.min(Math.max(1, Math.trunc(pageSize)), MAX_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(Math.max(0, total) / safeSize));
  const safePage = Math.min(Math.max(1, Math.trunc(page)), totalPages);
  return { page: safePage, pageSize: safeSize, total: Math.max(0, total), totalPages };
}

/** Inclusive 1-based item range shown on the current page, e.g. 21–40. */
export function pageRange(meta: PageMeta): { from: number; to: number } {
  if (meta.total === 0) return { from: 0, to: 0 };
  const from = (meta.page - 1) * meta.pageSize + 1;
  return { from, to: Math.min(meta.total, from + meta.pageSize - 1) };
}

/** Zero-based offset for database range queries. */
export function pageOffset(meta: Pick<PageMeta, "page" | "pageSize">): number {
  return (meta.page - 1) * meta.pageSize;
}

/**
 * Compact list of page numbers to render, with "ellipsis" gaps.
 * e.g. current 6 of 12 → [1, "ellipsis", 5, 6, 7, "ellipsis", 12]
 */
export function visiblePages(current: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: (number | "ellipsis")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push("ellipsis");
    out.push(p);
    prev = p;
  }
  return out;
}

/** Returns a new query string with `page` replaced, preserving every other filter. */
export function hrefForPage(
  pathname: string,
  searchParams: Record<string, string | string[] | undefined>,
  page: number,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (key === "page" || value === undefined) continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
