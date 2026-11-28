"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { nepalLocalToIso } from "@/lib/datetime";
import { bookingRequestSchema, type BookingRequestInput } from "@/lib/validation/booking";
import { getSessionUser } from "@/server/auth/session";
import { fromDatabaseError } from "@/server/errors";
import { logger } from "@/server/logger";
import { createSupabaseServerClient } from "@/server/supabase/server";
import { fieldErrors, type ActionResult } from "@/features/auth/action-result";

const FIELD_FOR_CODE: Record<string, string> = {
  SLOT_TOO_SOON: "startTime",
  SLOT_TOO_FAR: "date",
  OUTSIDE_AVAILABILITY: "startTime",
  PROVIDER_UNAVAILABLE: "date",
  OUTSIDE_SERVICE_AREA: "localLevelId",
};

/** Creates a booking REQUEST (never auto-confirmed). All rules are enforced by create_booking_request(). */
export async function createBookingRequestAction(
  input: BookingRequestInput,
): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Please log in to request a service." };
  if (user.status !== "ACTIVE") return { ok: false, message: "Your account is not active." };
  if (!user.roles.includes("CUSTOMER")) {
    return { ok: false, message: "Booking requests can only be made from a customer account." };
  }

  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };
  }
  const v = parsed.data;
  const start = nepalLocalToIso(v.date, v.startTime);
  const end = new Date(new Date(start).getTime() + v.durationHours * 3_600_000).toISOString();
  const requestId = (await headers()).get("x-request-id") ?? undefined;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_booking_request", {
    p_provider_service_id: v.providerServiceId,
    p_description: v.description,
    p_problem_details: v.problemDetails ?? "",
    p_special_instructions: v.specialInstructions ?? "",
    p_local_level_id: v.localLevelId,
    // Ward is optional; the SQL parameter accepts NULL but generated types can't express that.
    p_ward: v.ward ?? (null as unknown as number),
    p_address_line: v.addressLine,
    p_landmark: v.landmark ?? "",
    p_contact_phone: v.contactPhone,
    p_slot_start: start,
    p_slot_end: end,
    p_request_id: requestId,
  });

  if (error) {
    const appError = fromDatabaseError(error);
    if (appError.code === "INTERNAL") {
      logger.error(
        { event: "booking.create_failed", requestId, code: error.code },
        "Booking request failed",
      );
    }
    const field = FIELD_FOR_CODE[String(appError.code)];
    // A field-specific problem is shown on the field; the summary stays generic to avoid repeating it.
    return field
      ? {
          ok: false,
          message: "Check the highlighted fields.",
          fields: { [field]: [appError.message] },
        }
      : { ok: false, message: appError.message };
  }

  const bookingId = data?.[0]?.booking_id;
  if (!bookingId) return { ok: false, message: "Something went wrong. Please try again." };
  redirect(`/customer/bookings/${bookingId}?created=1`);
}
