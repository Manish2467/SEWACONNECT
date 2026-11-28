import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryIcon } from "@/components/discovery/category-icon";
import { ProviderResults, ProviderResultsSkeleton } from "@/components/discovery/provider-results";
import { parseSearchParams } from "@/lib/search/params";
import { getPublicCategories, getPublicCategory } from "@/server/data/providers";

export async function generateStaticParams() {
  const categories = await getPublicCategories();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getPublicCategory(slug);
  if (!category) return { title: "Service not found" };
  const title = `${category.name} services in Nepal`;
  const description =
    category.description ??
    `Find manually verified ${category.name.toLowerCase()} professionals across Nepal and request a booking.`;
  return {
    title,
    description,
    alternates: { canonical: `/services/${category.slug}` },
    openGraph: { title, description, url: `/services/${category.slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const category = await getPublicCategory(slug);
  if (!category) notFound();

  return (
    <div className="container-page py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link href="/services" className="hover:text-foreground">
          Services
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <span className="text-foreground">{category.name}</span>
      </nav>
      <div className="mb-8 flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
          <CategoryIcon name={category.icon} className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{category.name}</h1>
          {category.description && (
            <p className="mt-1 max-w-2xl text-muted-foreground">{category.description}</p>
          )}
        </div>
      </div>
      <Suspense fallback={<ProviderResultsSkeleton />}>
        <CategoryResults slug={category.slug} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryResults({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams: PageProps<"/services/[slug]">["searchParams"];
}) {
  const params = { ...parseSearchParams(await searchParams), category: slug };
  return <ProviderResults basePath={`/services/${slug}`} params={params} keep={{}} />;
}
