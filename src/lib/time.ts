import { cacheLife } from "next/cache";

/**
 * Current calendar year, cached so it can be used while statically rendering
 * (Cache Components disallow uncached `new Date()` during prerendering).
 */
export async function currentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
