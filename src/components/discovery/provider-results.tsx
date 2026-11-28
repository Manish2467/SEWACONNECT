import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { CardGridSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { buildPageMeta } from "@/lib/pagination";
import { toQueryString, type SearchParams } from "@/lib/search/params";
import { getLocationTree } from "@/server/data/locations";
import { searchProviders } from "@/server/data/providers";
import { FilterPanel } from "./filter-panel";
import { ProviderGrid } from "./provider-card";
import { SortSelect } from "./sort-select";

/**
 * Filters + sorted, paginated results. Filtering and pagination run in the
 * database (search_providers); only one page of results is ever fetched.
 */
export async function ProviderResults({
  basePath,
  params,
  keep,
}: {
  basePath: string;
  params: SearchParams;
  /** Context params preserved when filters change (q, location, category). */
  keep: Partial<SearchParams>;
}) {
  const [{ providers, total, page, pageSize }, { provinces, districts }] = await Promise.all([
    searchProviders(params),
    getLocationTree(),
  ]);
  const meta = buildPageMeta(page, pageSize, total);
  const searchParamsForLinks = Object.fromEntries(
    new URLSearchParams(toQueryString({ ...params, page: undefined }).slice(1)).entries(),
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <FilterPanel
        basePath={basePath}
        params={params}
        provinces={provinces}
        districts={districts}
        keep={keep}
      />
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total === 0
              ? "No professionals found"
              : `${total} ${total === 1 ? "professional" : "professionals"} found`}
          </p>
          {total > 1 && <SortSelect basePath={basePath} params={params} />}
        </div>
        {providers.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No professionals match your search"
            description="Try removing a filter, searching a nearby district, or browsing all services."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="outline">
                  <Link href={`${basePath}${toQueryString(keep)}`}>Clear filters</Link>
                </Button>
                <Button asChild>
                  <Link href="/services">Browse services</Link>
                </Button>
              </div>
            }
          />
        ) : (
          <>
            <h2 className="sr-only">Professionals</h2>
            <ProviderGrid providers={providers} />
            <PaginationNav meta={meta} pathname={basePath} searchParams={searchParamsForLinks} />
          </>
        )}
      </div>
    </div>
  );
}

export function ProviderResultsSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <div className="hidden space-y-4 lg:block">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
      <div className="space-y-5">
        <Skeleton className="h-5 w-48" />
        <CardGridSkeleton count={6} />
      </div>
    </div>
  );
}
