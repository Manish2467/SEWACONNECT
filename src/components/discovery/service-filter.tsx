"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { PublicCategory } from "@/server/data/providers";
import { CategoryCard } from "./category-card";

/** Instant filter over the (small, fully loaded) category list. Server-rendered with all items. */
export function ServiceFilter({ categories }: { categories: PublicCategory[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = q
    ? categories.filter((c) =>
        `${c.name} ${c.nameNe ?? ""} ${c.description ?? ""}`.toLowerCase().includes(q),
      )
    : categories;

  return (
    <div className="mt-8">
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Filter services"
          placeholder="Filter services"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {visible.length} services shown
      </p>
      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No services match “{query}”. Try a different word.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <li key={c.slug}>
              <CategoryCard category={c} showDescription />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
