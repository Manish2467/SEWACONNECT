"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toQueryString, type SearchParams, type SortOption } from "@/lib/search/params";

const LABELS: Record<SortOption, string> = {
  recommended: "Recommended",
  rating: "Highest rated",
  reviews: "Most reviewed",
  newest: "Recently added",
};

export function SortSelect({ basePath, params }: { basePath: string; params: SearchParams }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="sort" className="text-sm whitespace-nowrap text-muted-foreground">
        Sort by
      </label>
      <Select
        value={params.sort}
        onValueChange={(v) =>
          startTransition(() =>
            router.push(
              `${basePath}${toQueryString({ ...params, sort: v as SortOption, page: undefined })}`,
            ),
          )
        }
      >
        <SelectTrigger id="sort" size="sm" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {(Object.keys(LABELS) as SortOption[]).map((k) => (
            <SelectItem key={k} value={k}>
              {LABELS[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
