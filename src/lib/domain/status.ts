/**
 * Domain status vocabularies. These mirror the Postgres enums defined in
 * docs/DATABASE_DESIGN.md §2. Phase 2 adds a test asserting parity with the
 * generated database types.
 */

export const BOOKING_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "RESCHEDULE_REQUESTED",
  "IN_PROGRESS",
  "COMPLETION_PENDING",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
  "DISPUTED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ADDITIONAL_INFORMATION_REQUIRED",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const COMPLAINT_STATUSES = [
  "OPEN",
  "UNDER_REVIEW",
  "WAITING_FOR_RESPONSE",
  "RESOLVED",
  "CLOSED",
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "PENDING",
  "SUCCESS",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ACCOUNT_STATUSES = ["ACTIVE", "SUSPENDED", "PENDING_DELETION", "DELETED"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** Credential types an admin can review individually. Each maps to one public badge scope. */
export const CREDENTIAL_TYPES = [
  "IDENTITY",
  "QUALIFICATION",
  "ADDRESS",
  "REFERENCE",
  "OTHER",
] as const;
export type CredentialType = (typeof CREDENTIAL_TYPES)[number];

export const PRICING_TYPES = [
  "FIXED",
  "STARTING_FROM",
  "HOURLY",
  "REQUIRES_INSPECTION",
  "CUSTOM_QUOTE",
] as const;
export type PricingType = (typeof PRICING_TYPES)[number];
