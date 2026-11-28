import type { BookingStatus } from "./status";

export type BookingActor = "CUSTOMER" | "PROVIDER" | "ADMIN" | "SYSTEM";

export type BookingTransition = {
  action: string;
  from: BookingStatus;
  to: BookingStatus;
  actor: BookingActor;
  requiresReason: boolean;
};

/**
 * Mirror of public.booking_transitions (authoritative, enforced by the
 * booking_transition() RPC). Used only to decide which actions to offer in the
 * UI. An integration test asserts this list equals the database table.
 */
export const BOOKING_TRANSITIONS: readonly BookingTransition[] = [
  { action: "ACCEPT", from: "PENDING", to: "ACCEPTED", actor: "PROVIDER", requiresReason: false },
  { action: "REJECT", from: "PENDING", to: "REJECTED", actor: "PROVIDER", requiresReason: true },
  { action: "CANCEL", from: "PENDING", to: "CANCELLED", actor: "CUSTOMER", requiresReason: true },
  { action: "CANCEL", from: "ACCEPTED", to: "CANCELLED", actor: "CUSTOMER", requiresReason: true },
  { action: "CANCEL", from: "ACCEPTED", to: "CANCELLED", actor: "PROVIDER", requiresReason: true },
  {
    action: "CANCEL",
    from: "RESCHEDULE_REQUESTED",
    to: "CANCELLED",
    actor: "CUSTOMER",
    requiresReason: true,
  },
  {
    action: "CANCEL",
    from: "RESCHEDULE_REQUESTED",
    to: "CANCELLED",
    actor: "PROVIDER",
    requiresReason: true,
  },
  {
    action: "REQUEST_RESCHEDULE",
    from: "ACCEPTED",
    to: "RESCHEDULE_REQUESTED",
    actor: "CUSTOMER",
    requiresReason: true,
  },
  {
    action: "REQUEST_RESCHEDULE",
    from: "ACCEPTED",
    to: "RESCHEDULE_REQUESTED",
    actor: "PROVIDER",
    requiresReason: true,
  },
  {
    action: "ACCEPT_RESCHEDULE",
    from: "RESCHEDULE_REQUESTED",
    to: "ACCEPTED",
    actor: "CUSTOMER",
    requiresReason: false,
  },
  {
    action: "ACCEPT_RESCHEDULE",
    from: "RESCHEDULE_REQUESTED",
    to: "ACCEPTED",
    actor: "PROVIDER",
    requiresReason: false,
  },
  {
    action: "DECLINE_RESCHEDULE",
    from: "RESCHEDULE_REQUESTED",
    to: "ACCEPTED",
    actor: "CUSTOMER",
    requiresReason: false,
  },
  {
    action: "DECLINE_RESCHEDULE",
    from: "RESCHEDULE_REQUESTED",
    to: "ACCEPTED",
    actor: "PROVIDER",
    requiresReason: false,
  },
  {
    action: "START",
    from: "ACCEPTED",
    to: "IN_PROGRESS",
    actor: "PROVIDER",
    requiresReason: false,
  },
  {
    action: "MARK_COMPLETE",
    from: "IN_PROGRESS",
    to: "COMPLETION_PENDING",
    actor: "PROVIDER",
    requiresReason: false,
  },
  {
    action: "CONFIRM_COMPLETION",
    from: "COMPLETION_PENDING",
    to: "COMPLETED",
    actor: "CUSTOMER",
    requiresReason: false,
  },
  {
    action: "DISPUTE",
    from: "IN_PROGRESS",
    to: "DISPUTED",
    actor: "CUSTOMER",
    requiresReason: true,
  },
  {
    action: "DISPUTE",
    from: "IN_PROGRESS",
    to: "DISPUTED",
    actor: "PROVIDER",
    requiresReason: true,
  },
  {
    action: "DISPUTE",
    from: "COMPLETION_PENDING",
    to: "DISPUTED",
    actor: "CUSTOMER",
    requiresReason: true,
  },
  {
    action: "ADMIN_COMPLETE",
    from: "DISPUTED",
    to: "COMPLETED",
    actor: "ADMIN",
    requiresReason: true,
  },
  {
    action: "ADMIN_COMPLETE",
    from: "COMPLETION_PENDING",
    to: "COMPLETED",
    actor: "ADMIN",
    requiresReason: true,
  },
  {
    action: "ADMIN_CANCEL",
    from: "DISPUTED",
    to: "CANCELLED",
    actor: "ADMIN",
    requiresReason: true,
  },
];

/** Actions an actor may take on a booking in a given status (UI hint only). */
export function availableActions(status: BookingStatus, actor: BookingActor): BookingTransition[] {
  return BOOKING_TRANSITIONS.filter((t) => t.from === status && t.actor === actor);
}
