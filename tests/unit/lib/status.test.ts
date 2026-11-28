import { describe, expect, it } from "vitest";
import messages from "@/messages/en.json";
import {
  ACCOUNT_STATUSES,
  BOOKING_STATUSES,
  COMPLAINT_STATUSES,
  CREDENTIAL_TYPES,
  PAYMENT_STATUSES,
  VERIFICATION_STATUSES,
} from "@/lib/domain/status";
import {
  accountTone,
  bookingTone,
  complaintTone,
  paymentTone,
  verificationTone,
} from "@/lib/domain/status-tone";

const cases = [
  ["booking", BOOKING_STATUSES, bookingTone],
  ["verification", VERIFICATION_STATUSES, verificationTone],
  ["complaint", COMPLAINT_STATUSES, complaintTone],
  ["payment", PAYMENT_STATUSES, paymentTone],
  ["account", ACCOUNT_STATUSES, accountTone],
] as const;

describe.each(cases)("%s statuses", (kind, statuses, tones) => {
  it("have a tone and an English label for every value", () => {
    const labels = messages.status[kind] as Record<string, string>;
    for (const s of statuses) {
      expect(tones).toHaveProperty(s);
      expect(labels[s], `missing label status.${kind}.${s}`).toBeTruthy();
    }
    expect(Object.keys(labels).sort()).toEqual([...statuses].sort());
  });
});

describe("verification badge copy", () => {
  it("exists for every credential type and never over-claims", () => {
    const copy = messages.verificationBadge as Record<string, string>;
    for (const type of CREDENTIAL_TYPES) expect(copy[type]).toBeTruthy();
    const all = JSON.stringify(messages).toLowerCase();
    for (const banned of ["guaranteed safe", "certified safe", "100% safe", "fully licensed"]) {
      expect(all).not.toContain(banned);
    }
  });
});
