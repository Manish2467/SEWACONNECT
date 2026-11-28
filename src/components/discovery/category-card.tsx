import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PublicCategory } from "@/server/data/providers";
import { CategoryIcon } from "./category-icon";

export function CategoryCard({
  category,
  showDescription = false,
}: {
  category: PublicCategory;
  showDescription?: boolean;
}) {
  return (
    <Link
      href={`/services/${category.slug}`}
      className="group flex h-full flex-col rounded-2xl border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-primary-subtle/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary-subtle text-primary">
        <CategoryIcon name={category.icon} className="size-5" />
      </span>
      <h3 className="mt-4 font-semibold">{category.name}</h3>
      {showDescription && category.description && (
        <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
      )}
      <p className="mt-auto flex items-center justify-between pt-3 text-sm text-muted-foreground">
        <span>
          {category.providerCount === 0
            ? "No providers yet"
            : `${category.providerCount} ${category.providerCount === 1 ? "provider" : "providers"}`}
        </span>
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </p>
    </Link>
  );
}
