import type { Metadata } from "next";
import { Suspense } from "react";
import { ProviderResults, ProviderResultsSkeleton } from "@/components/discovery/provider-results";
import { SearchBar } from "@/components/discovery/search-bar";
import { parseSearchParams } from "@/lib/search/params";
import { getPublicCategory } from "@/server/data/providers";

export const metadata: Metadata = {
  title: "Find professionals",
  description:
    "Search manually verified service professionals across Nepal by service, name and location.",
  alternates: { canonical: "/search" },
  // Result pages for arbitrary queries are not indexed; categories are the indexable entry points.
  robots: { index: false, follow: true },
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="text-2xl font-semibold sm:text-3xl">Find professionals</h1>
      <Suspense fallback={<ProviderResultsSkeleton />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchContent({
  searchParams,
}: {
  searchParams: PageProps<"/search">["searchParams"];
}) {
  const params = parseSearchParams(await searchParams);
  const category = params.category ? await getPublicCategory(params.category) : null;
  return (
    <>
      <SearchBar
        q={params.q}
        location={params.location}
        category={params.category}
        className="mt-5 mb-4"
      />
      {category && (
        <p className="mb-6 text-sm text-muted-foreground">
          Showing results in <span className="font-medium text-foreground">{category.name}</span>.
        </p>
      )}
      <div className="mt-6">
        <ProviderResults
          basePath="/search"
          params={params}
          keep={{ q: params.q, location: params.location, category: params.category }}
        />
      </div>
    </>
  );
}
