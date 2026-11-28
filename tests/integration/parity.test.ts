import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from "@/lib/auth/permissions";
import { BOOKING_TRANSITIONS } from "@/lib/domain/booking-transitions";
import {
  ACCOUNT_STATUSES,
  BOOKING_STATUSES,
  COMPLAINT_STATUSES,
  CREDENTIAL_TYPES,
  PAYMENT_STATUSES,
  PRICING_TYPES,
  VERIFICATION_STATUSES,
} from "@/lib/domain/status";
import { withDb } from "./helpers";

const sorted = (xs: readonly string[]) => [...xs].sort();

describe("TypeScript mirrors match the database", () => {
  it("permission catalogue", async () => {
    const rows = await withDb((db) =>
      db.query<{ key: string }>("select key from public.admin_permissions"),
    );
    expect(sorted(rows.rows.map((r) => r.key))).toEqual(sorted(PERMISSIONS));
  });

  it("default role → permission mapping", async () => {
    const rows = await withDb((db) =>
      db.query<{ role: string; permission_key: string }>(
        "select role, permission_key from public.admin_role_permissions",
      ),
    );
    for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      expect(sorted(rows.rows.filter((r) => r.role === role).map((r) => r.permission_key))).toEqual(
        sorted(perms),
      );
    }
  });

  it.each([
    ["booking_status", BOOKING_STATUSES],
    ["verification_status", VERIFICATION_STATUSES],
    ["complaint_status", COMPLAINT_STATUSES],
    ["payment_status", PAYMENT_STATUSES],
    ["account_status", ACCOUNT_STATUSES],
    ["credential_type", CREDENTIAL_TYPES],
    ["pricing_type", PRICING_TYPES],
  ] as const)("enum %s", async (enumName, values) => {
    const rows = await withDb((db) =>
      db.query<{ v: string }>(`select unnest(enum_range(null::public.${enumName}))::text as v`),
    );
    expect(rows.rows.map((r) => r.v)).toEqual([...values]);
  });

  it("booking transition table", async () => {
    const rows = await withDb((db) =>
      db.query(
        "select action, from_status, to_status, actor, requires_reason from public.booking_transitions",
      ),
    );
    const fromDb = rows.rows.map(
      (r) => `${r.action}|${r.from_status}|${r.to_status}|${r.actor}|${r.requires_reason}`,
    );
    const fromTs = BOOKING_TRANSITIONS.map(
      (t) => `${t.action}|${t.from}|${t.to}|${t.actor}|${t.requiresReason}`,
    );
    expect(sorted(fromDb)).toEqual(sorted(fromTs));
  });
});
