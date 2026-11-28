import type {
  AccountStatus,
  BookingStatus,
  ComplaintStatus,
  PaymentStatus,
  VerificationStatus,
} from "./status";

/** Visual tone for status badges. Mapped to design tokens in <StatusBadge>. */
export type Tone = "neutral" | "info" | "warning" | "success" | "danger" | "brand";

export const bookingTone: Record<BookingStatus, Tone> = {
  PENDING: "warning",
  ACCEPTED: "brand",
  RESCHEDULE_REQUESTED: "warning",
  IN_PROGRESS: "info",
  COMPLETION_PENDING: "info",
  COMPLETED: "success",
  REJECTED: "neutral",
  CANCELLED: "neutral",
  DISPUTED: "danger",
};

export const verificationTone: Record<VerificationStatus, Tone> = {
  DRAFT: "neutral",
  SUBMITTED: "info",
  UNDER_REVIEW: "info",
  ADDITIONAL_INFORMATION_REQUIRED: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  EXPIRED: "neutral",
};

export const complaintTone: Record<ComplaintStatus, Tone> = {
  OPEN: "warning",
  UNDER_REVIEW: "info",
  WAITING_FOR_RESPONSE: "warning",
  RESOLVED: "success",
  CLOSED: "neutral",
};

export const paymentTone: Record<PaymentStatus, Tone> = {
  PENDING: "warning",
  SUCCESS: "success",
  FAILED: "danger",
  REFUNDED: "neutral",
  PARTIALLY_REFUNDED: "info",
};

export const accountTone: Record<AccountStatus, Tone> = {
  ACTIVE: "success",
  SUSPENDED: "danger",
  PENDING_DELETION: "warning",
  DELETED: "neutral",
};
