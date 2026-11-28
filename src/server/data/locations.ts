import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createSupabasePublicClient } from "@/server/supabase/server";

export type ProvinceOption = { id: number; name: string };
export type DistrictOption = { id: number; provinceId: number; name: string };
export type LocalLevelOption = { id: number; name: string; type: string };

/** Provinces and districts (small, rarely changing reference data). */
export async function getLocationTree(): Promise<{
  provinces: ProvinceOption[];
  districts: DistrictOption[];
}> {
  "use cache";
  cacheLife("hours");
  cacheTag("locations");
  const supabase = createSupabasePublicClient();
  const [provinces, districts] = await Promise.all([
    supabase.from("provinces").select("id, name_en").order("id"),
    supabase.from("districts").select("id, province_id, name_en").order("name_en"),
  ]);
  if (provinces.error || districts.error) throw new Error("Failed to load locations");
  return {
    provinces: provinces.data.map((p) => ({ id: p.id, name: p.name_en })),
    districts: districts.data.map((d) => ({
      id: d.id,
      provinceId: d.province_id,
      name: d.name_en,
    })),
  };
}

export async function getLocalLevels(districtId: number): Promise<LocalLevelOption[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("locations");
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("local_levels")
    .select("id, name_en, type")
    .eq("district_id", districtId)
    .eq("is_active", true)
    .order("name_en");
  if (error) throw new Error("Failed to load local levels");
  return data.map((l) => ({ id: l.id, name: l.name_en, type: l.type }));
}
