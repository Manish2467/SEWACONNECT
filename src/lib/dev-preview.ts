import { notFound } from "next/navigation";

/**
 * Guard for routes that exist only to preview UI before their backend lands
 * (component gallery; dashboard shells until Phase 2 authentication).
 *
 * In production builds these routes return 404, so unfinished, unauthenticated
 * dashboards can never be reached on a deployed site.
 */
export function assertDevPreview(): void {
  if (process.env.NODE_ENV === "production") notFound();
}
