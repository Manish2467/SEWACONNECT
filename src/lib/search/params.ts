import { z } from "zod";

/**
 * Provider search parameters, read from (and written to) the URL so every
 * search can be shared and revisited (master prompt §6.3). Invalid values are
 * dropped rather than causing an error page.
 */
export const SORT_OPTIONS = ["recommended", "rating", "reviews", "newest"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export const SEARCH_PAGE_SIZE = 12;

const optionalInt = (min: number, max: number) =>
  z
    .preprocess(
      (v) => (v === "" || v === undefined ? undefined : v),
      z.coerce.number().int().min(min).max(max).optional(),
    )
    .catch(undefined);

const optionalText = (max: number) =>
  z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, max) : undefined),
      z.string().optional(),
    )
    .catch(undefined);

export const searchParamsSchema = z.object({
  q: optionalText(100),
  location: optionalText(100),
  category: z
    .preprocess(
      (v) => (v === "" ? undefined : v),
      z
        .string()
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
        .max(60)
        .optional(),
    )
    .catch(undefined),
  province: optionalInt(1, 7),
  district: optionalInt(1, 9999),
  municipality: optionalInt(1, 99_999_999),
  verified: z.preprocess((v) => v === "1" || v === "true", z.boolean()).catch(false),
  rating: optionalInt(1, 5),
  minPrice: optionalInt(0, 10_000_000),
  maxPrice: optionalInt(0, 10_000_000),
  experience: optionalInt(0, 60),
  availableOn: z
    .preprocess(
      (v) => (v === "" ? undefined : v),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    )
    .catch(undefined),
  sort: z.enum(SORT_OPTIONS).catch("recommended"),
  page: optionalInt(1, 500),
});

export type SearchParams = z.infer<typeof searchParamsSchema>;
export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseSearchParams(raw: RawSearchParams): SearchParams {
  const flat = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  return searchParamsSchema.parse(flat);
}

/** Number of active filters (excluding text query, sort and page) for UI badges. */
export function activeFilterCount(p: SearchParams): number {
  return [
    p.province,
    p.district,
    p.municipality,
    p.verified || undefined,
    p.rating,
    p.minPrice,
    p.maxPrice,
    p.experience,
    p.availableOn,
  ].filter((v) => v !== undefined).length;
}

/** Serialises params back to a query string, omitting defaults. */
export function toQueryString(p: Partial<SearchParams>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(p)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    if (key === "sort" && value === "recommended") continue;
    if (key === "page" && value === 1) continue;
    qs.set(key, value === true ? "1" : String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}
