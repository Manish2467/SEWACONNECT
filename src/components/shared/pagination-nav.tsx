import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hrefForPage, pageRange, visiblePages, type PageMeta } from "@/lib/pagination";

type PaginationNavProps = {
  meta: PageMeta;
  pathname: string;
  searchParams: Record<string, string | string[] | undefined>;
  className?: string;
};

/**
 * Link-based pagination: every page is a real URL, so it works without
 * JavaScript, is shareable and is crawlable on public listings.
 */
export function PaginationNav({ meta, pathname, searchParams, className }: PaginationNavProps) {
  const t = useTranslations("common");
  const { from, to } = pageRange(meta);
  const prev = meta.page > 1 ? hrefForPage(pathname, searchParams, meta.page - 1) : null;
  const next =
    meta.page < meta.totalPages ? hrefForPage(pathname, searchParams, meta.page + 1) : null;

  return (
    <div
      className={cn("flex flex-col items-center gap-3 sm:flex-row sm:justify-between", className)}
    >
      <p className="text-sm text-muted-foreground">
        {t("resultsRange", { from, to, total: meta.total })}
      </p>
      {meta.totalPages > 1 && (
        <nav aria-label={t("pageOf", { page: meta.page, total: meta.totalPages })}>
          <ul className="flex items-center gap-1">
            <li>
              <PageLink href={prev} label={t("previous")}>
                <ChevronLeft aria-hidden="true" />
                <span className="hidden sm:inline">{t("previous")}</span>
              </PageLink>
            </li>
            {visiblePages(meta.page, meta.totalPages).map((p, i) =>
              p === "ellipsis" ? (
                <li
                  key={`e${i}`}
                  className="hidden px-2 text-muted-foreground sm:block"
                  aria-hidden="true"
                >
                  …
                </li>
              ) : (
                <li key={p} className={cn(p !== meta.page && "hidden sm:block")}>
                  <Link
                    href={hrefForPage(pathname, searchParams, p)}
                    aria-current={p === meta.page ? "page" : undefined}
                    className={buttonVariants({
                      variant: p === meta.page ? "outline" : "ghost",
                      size: "icon",
                    })}
                  >
                    {p}
                  </Link>
                </li>
              ),
            )}
            <li>
              <PageLink href={next} label={t("next")}>
                <span className="hidden sm:inline">{t("next")}</span>
                <ChevronRight aria-hidden="true" />
              </PageLink>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}

function PageLink({
  href,
  label,
  children,
}: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) {
  const classes = buttonVariants({ variant: "ghost" });
  if (!href) {
    return (
      <span
        aria-disabled="true"
        aria-label={label}
        className={cn(classes, "pointer-events-none opacity-40")}
      >
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={classes}>
      {children}
    </Link>
  );
}
