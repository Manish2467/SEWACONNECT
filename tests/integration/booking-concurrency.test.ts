import { describe, expect, it } from "vitest";
import { createSignedInUser, makeBookable, nepalSlot, withDb } from "./helpers";

describe("S10: concurrent acceptance of overlapping bookings", () => {
  it("exactly one of two simultaneous accepts succeeds", async () => {
    const provider = await createSignedInUser("PROVIDER");
    const { serviceId, localLevelId } = await makeBookable(provider.id);
    const slotA = nepalSlot(4, 10, 2);
    const slotB = nepalSlot(4, 11, 2); // overlaps slotA by one hour

    const bookingIds: string[] = [];
    for (const slot of [slotA, slotB]) {
      const customer = await createSignedInUser("CUSTOMER");
      const { data, error } = await customer.client.rpc("create_booking_request", {
        p_provider_service_id: serviceId,
        p_description: "Concurrency test booking request",
        p_problem_details: "",
        p_special_instructions: "",
        p_local_level_id: localLevelId,
        p_ward: 1,
        p_address_line: "Test address",
        p_landmark: "",
        p_contact_phone: "+9779800000009",
        p_slot_start: slot.start,
        p_slot_end: slot.end,
      });
      expect(error).toBeNull();
      bookingIds.push(data![0]!.booking_id);
    }

    // Two independent HTTP requests → two concurrent database transactions.
    const results = await Promise.all(
      bookingIds.map((id) =>
        provider.client.rpc("booking_transition", { p_booking_id: id, p_action: "ACCEPT" }),
      ),
    );
    const succeeded = results.filter((r) => !r.error);
    const failed = results.filter((r) => r.error);
    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0]!.error!.message).toMatch(/^SC:SLOT_CONFLICT/);

    const statuses = await withDb((db) =>
      db.query<{ status: string }>(
        "select status::text as status from public.bookings where id = any($1)",
        [bookingIds],
      ),
    );
    expect(statuses.rows.map((r) => r.status).sort()).toEqual(["ACCEPTED", "PENDING"]);
  });
});
