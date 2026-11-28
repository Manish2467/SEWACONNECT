import type { MetadataRoute } from "next";
import { publicEnv } from "@/config/env";
import { getPublicCategories, getPublicProviderSlugs } from "@/server/data/providers";

const STATIC_PATHS = [
  "",
  "/services",
  "/how-it-works",
  "/become-a-provider",
  "/about",
  "/contact",
  "/faq",
  "/provider-guidelines",
  "/customer-guidelines",
  "/terms-and-conditions",
  "/privacy-policy",
];

/** Public pages only. Private areas, search result pages and demo profiles are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL;
  const [categories, providers] = await Promise.all([
    getPublicCategories(),
    getPublicProviderSlugs(),
  ]);
  return [
    ...STATIC_PATHS.map((path) => ({
      url: `${base}${path}`,
      changeFrequency: "weekly" as const,
      priority: path ? 0.6 : 1,
    })),
    ...categories.map((c) => ({
      url: `${base}/services/${c.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...providers
      .filter((p) => !p.isDemo)
      .map((p) => ({
        url: `${base}/providers/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
  ];
}
