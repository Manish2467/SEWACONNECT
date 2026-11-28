import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getLocalLevels } from "@/server/data/locations";

const querySchema = z.object({ districtId: z.coerce.number().int().min(1).max(9999) });

/** GET /api/locations?districtId=305 → local levels in that district (public reference data). */
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse({
    districtId: request.nextUrl.searchParams.get("districtId"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "districtId must be a positive integer." } },
      { status: 400 },
    );
  }
  const localLevels = await getLocalLevels(parsed.data.districtId);
  return NextResponse.json(
    { data: localLevels },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
