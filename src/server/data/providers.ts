import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CredentialType, PricingType } from "@/lib/domain/status";
import { SEARCH_PAGE_SIZE, type SearchParams } from "@/lib/search/params";
import { createSupabasePublicClient } from "@/server/supabase/server";

/*
 * Public discovery reads. Every query uses the anonymous client, so RLS
 * guarantees only public data (ACTIVE providers, active services, unrevoked
 * credentials) can be returned. Results are cached briefly and tagged so admin
 * changes (Phase 6) can revalidate them.
 */

export type ProviderCardData = {
  id: string;
  slug: string;
  publicName: string;
  headline: string | null;
  photoPath: string | null;
  yearsExperience: number | null;
  ratingAvg: number | null;
  ratingCount: number;
  isFeatured: boolean;
  acceptingBookings: boolean;
  primaryCategory: string | null;
  locationName: string | null;
  districtName: string | null;
  startingPrice: number | null;
  startingPriceType: PricingType | null;
  hasQuoteOnlyServices: boolean;
  credentialTypes: CredentialType[];
};

export type SearchResult = {
  providers: ProviderCardData[];
  total: number;
  page: number;
  pageSize: number;
};

type SearchRow = {
  id: string;
  slug: string;
  public_name: string;
  headline: string | null;
  photo_path: string | null;
  years_experience: number | null;
  rating_avg: number | null;
  rating_count: number;
  is_featured: boolean;
  accepting_bookings: boolean;
  primary_category: string | null;
  location_name: string | null;
  district_name: string | null;
  starting_price: number | null;
  starting_price_type: PricingType | null;
  has_quote_only_services: boolean;
  credential_types: CredentialType[] | null;
  total_count: number;
};

function toCard(r: SearchRow): ProviderCardData {
  return {
    id: r.id,
    slug: r.slug,
    publicName: r.public_name,
    headline: r.headline,
    photoPath: r.photo_path,
    yearsExperience: r.years_experience,
    ratingAvg: r.rating_avg == null ? null : Number(r.rating_avg),
    ratingCount: r.rating_count,
    isFeatured: r.is_featured,
    acceptingBookings: r.accepting_bookings,
    primaryCategory: r.primary_category,
    locationName: r.location_name,
    districtName: r.district_name,
    startingPrice: r.starting_price == null ? null : Number(r.starting_price),
    startingPriceType: r.starting_price_type,
    hasQuoteOnlyServices: r.has_quote_only_services,
    credentialTypes: r.credential_types ?? [],
  };
}

export async function searchProviders(
  params: SearchParams,
  pageSize = SEARCH_PAGE_SIZE,
): Promise<SearchResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("providers");
  const page = params.page ?? 1;
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("search_providers", {
    p_q: params.q,
    p_category_slug: params.category,
    p_location: params.location,
    p_province_id: params.province,
    p_district_id: params.district,
    p_local_level_id: params.municipality,
    p_verified_only: params.verified,
    p_min_rating: params.rating,
    p_min_price: params.minPrice,
    p_max_price: params.maxPrice,
    p_min_experience: params.experience,
    p_available_on: params.availableOn,
    p_sort: params.sort.toUpperCase(),
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) throw new Error(`Provider search failed: ${error.code}`);
  const rows = (data ?? []) as unknown as SearchRow[];
  return { providers: rows.map(toCard), total: Number(rows[0]?.total_count ?? 0), page, pageSize };
}

export type PublicCategory = {
  id: string;
  slug: string;
  name: string;
  nameNe: string | null;
  description: string | null;
  icon: string | null;
  imagePath: string | null;
  providerCount: number;
};

export async function getPublicCategories(): Promise<PublicCategory[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("categories", "providers");
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("list_public_categories");
  if (error) throw new Error(`Category list failed: ${error.code}`);
  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name_en,
    nameNe: c.name_ne,
    description: c.description,
    icon: c.icon,
    imagePath: c.image_path,
    providerCount: c.provider_count,
  }));
}

export async function getPublicCategory(slug: string): Promise<PublicCategory | null> {
  const categories = await getPublicCategories();
  return categories.find((c) => c.slug === slug) ?? null;
}

export type PopularLocation = {
  districtId: number;
  slug: string;
  name: string;
  province: string;
  providerCount: number;
};

export async function getPopularLocations(limit = 8): Promise<PopularLocation[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("providers", "locations");
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("popular_locations", { p_limit: limit });
  if (error) throw new Error(`Popular locations failed: ${error.code}`);
  return (data ?? []).map((l) => ({
    districtId: l.district_id,
    slug: l.district_slug,
    name: l.district_name,
    province: l.province_name,
    providerCount: l.provider_count,
  }));
}

/** Featured providers (set by admins via promotions). Empty when none are featured. */
export async function getFeaturedProviders(limit = 6): Promise<ProviderCardData[]> {
  const { providers } = await searchProviders({ sort: "recommended", verified: false }, 24);
  return providers.filter((p) => p.isFeatured).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Provider profile
// ---------------------------------------------------------------------------

export type PublicService = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  categorySlug: string;
  pricingType: PricingType;
  priceAmount: number | null;
  priceUnit: string | null;
};

export type PublicProviderProfile = {
  id: string;
  slug: string;
  publicName: string;
  headline: string | null;
  bio: string | null;
  photoPath: string | null;
  yearsExperience: number | null;
  languages: string[];
  ratingAvg: number | null;
  ratingCount: number;
  acceptingBookings: boolean;
  approvedAt: string | null;
  isDemo: boolean;
  primaryCategory: { name: string; slug: string } | null;
  baseLocation: string | null;
  services: PublicService[];
  serviceAreas: { id: number; name: string; district: string }[];
  availability: { dayOfWeek: number; start: string; end: string }[];
  credentials: { type: CredentialType; label: string; verifiedAt: string }[];
  portfolio: { id: string; path: string; caption: string | null }[];
  experience: {
    id: string;
    title: string;
    organisation: string | null;
    startYear: number | null;
    endYear: number | null;
  }[];
};

export async function getPublicProvider(slug: string): Promise<PublicProviderProfile | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("providers", `provider:${slug}`);
  const supabase = createSupabasePublicClient();
  const { data: p, error } = await supabase
    .from("provider_profiles")
    .select(
      `id, slug, public_name, headline, bio, photo_path, years_experience, languages, rating_avg, rating_count,
       accepting_bookings, approved_at, is_demo,
       primary_category:service_categories!provider_profiles_primary_category_id_fkey(name_en, slug),
       base:local_levels!provider_profiles_base_local_level_id_fkey(name_en, district:districts(name_en))`,
    )
    .eq("slug", slug)
    .eq("status", "ACTIVE")
    .maybeSingle();
  if (error) throw new Error(`Provider lookup failed: ${error.code}`);
  if (!p) return null;

  const [services, areas, availability, credentials, media, experience] = await Promise.all([
    supabase
      .from("provider_services")
      .select(
        "id, title, description, pricing_type, price_amount, price_unit, category:service_categories(name_en, slug)",
      )
      .eq("provider_id", p.id)
      .order("created_at"),
    supabase
      .from("provider_service_areas")
      .select("local_level:local_levels(id, name_en, district:districts(name_en))")
      .eq("provider_id", p.id),
    supabase
      .from("provider_availability")
      .select("day_of_week, start_time, end_time")
      .eq("provider_id", p.id)
      .order("day_of_week")
      .order("start_time"),
    supabase
      .from("provider_credentials")
      .select("credential_type, label, verified_at")
      .eq("provider_id", p.id)
      .is("revoked_at", null)
      .order("credential_type"),
    supabase
      .from("service_media")
      .select("id, storage_path, caption")
      .eq("provider_id", p.id)
      .order("sort_order")
      .limit(12),
    supabase
      .from("provider_experience")
      .select("id, title, organisation, start_year, end_year")
      .eq("provider_id", p.id)
      .order("start_year", { ascending: false }),
  ]);

  const base = p.base as { name_en: string; district: { name_en: string } | null } | null;
  const category = p.primary_category as { name_en: string; slug: string } | null;

  return {
    id: p.id,
    slug: String(p.slug),
    publicName: p.public_name,
    headline: p.headline,
    bio: p.bio,
    photoPath: p.photo_path,
    yearsExperience: p.years_experience,
    languages: p.languages,
    ratingAvg: p.rating_avg == null ? null : Number(p.rating_avg),
    ratingCount: p.rating_count,
    acceptingBookings: p.accepting_bookings,
    approvedAt: p.approved_at,
    isDemo: p.is_demo,
    primaryCategory: category ? { name: category.name_en, slug: category.slug } : null,
    baseLocation: base ? [base.name_en, base.district?.name_en].filter(Boolean).join(", ") : null,
    services: (services.data ?? []).map((s) => {
      const c = s.category as unknown as { name_en: string; slug: string };
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        category: c.name_en,
        categorySlug: c.slug,
        pricingType: s.pricing_type,
        priceAmount: s.price_amount == null ? null : Number(s.price_amount),
        priceUnit: s.price_unit,
      };
    }),
    serviceAreas: (areas.data ?? [])
      .map(
        (a) =>
          a.local_level as unknown as {
            id: number;
            name_en: string;
            district: { name_en: string };
          },
      )
      .map((l) => ({ id: l.id, name: l.name_en, district: l.district.name_en }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    availability: (availability.data ?? []).map((a) => ({
      dayOfWeek: a.day_of_week,
      start: a.start_time,
      end: a.end_time,
    })),
    credentials: (credentials.data ?? []).map((c) => ({
      type: c.credential_type,
      label: c.label,
      verifiedAt: c.verified_at,
    })),
    portfolio: (media.data ?? []).map((m) => ({
      id: m.id,
      path: m.storage_path,
      caption: m.caption,
    })),
    experience: (experience.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      organisation: e.organisation,
      startYear: e.start_year,
      endYear: e.end_year,
    })),
  };
}

export type PublicReview = {
  id: string;
  rating: number;
  body: string;
  createdAt: string;
  reviewerName: string;
  providerReply: string | null;
  serviceTitle: string | null;
  isDemo: boolean;
};

export async function getProviderReviews(
  providerId: string,
  page = 1,
  pageSize = 10,
): Promise<{ reviews: PublicReview[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviews", `reviews:${providerId}`);
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("public_provider_reviews", {
    p_provider_id: providerId,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) throw new Error(`Reviews failed: ${error.code}`);
  const rows = data ?? [];
  return {
    total: Number(rows[0]?.total_count ?? 0),
    reviews: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      body: r.body,
      createdAt: r.created_at,
      reviewerName: r.reviewer_name,
      providerReply: r.provider_reply,
      serviceTitle: r.service_title,
      isDemo: r.is_demo,
    })),
  };
}

/** Slugs of all public, non-demo providers (sitemap). Demo profiles are never indexed. */
export async function getPublicProviderSlugs(): Promise<
  { slug: string; updatedAt: string; isDemo: boolean }[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("providers");
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("provider_profiles")
    .select("slug, updated_at, is_demo")
    .eq("status", "ACTIVE")
    .limit(50_000);
  if (error) throw new Error(`Provider slugs failed: ${error.code}`);
  return (data ?? []).map((p) => ({
    slug: String(p.slug),
    updatedAt: p.updated_at,
    isDemo: p.is_demo,
  }));
}
