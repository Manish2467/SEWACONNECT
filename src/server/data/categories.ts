import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createSupabasePublicClient } from "@/server/supabase/server";

export type CategoryOption = { id: string; slug: string; name: string };

/** Active top-level categories, in admin-defined order. */
export async function getActiveCategories(): Promise<CategoryOption[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("service_categories")
    .select("id, slug, name_en")
    .is("parent_id", null)
    .order("sort_order");
  if (error) throw new Error("Failed to load categories");
  return data.map((c) => ({ id: c.id, slug: c.slug, name: c.name_en }));
}
