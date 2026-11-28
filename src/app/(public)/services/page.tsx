import type { Metadata } from "next";
import { Suspense } from "react";
import { ServiceFilter } from "@/components/discovery/service-filter";
import { EmptyState } from "@/components/shared/empty-state";
import { CardGridSkeleton } from "@/components/shared/skeletons";
import { getPublicCategories } from "@/server/data/providers";

export const metadata: Metadata = {
  title: "All services",
  description:
    "Browse home and everyday services offered by verified local professionals across Nepal.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="text-2xl font-semibold sm:text-3xl">Services</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Choose a service to see professionals near you. Provider counts include only approved,
        active professionals.
      </p>
      <Suspense fallback={<CardGridSkeleton count={9} className="mt-8" />}>
        <ServiceList />
      </Suspense>
    </div>
  );
}

async function ServiceList() {
  const categories = await getPublicCategories();
  if (categories.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        title="No services available yet"
        description="Please check back soon."
      />
    );
  }
  return <ServiceFilter categories={categories} />;
}
