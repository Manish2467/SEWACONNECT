/**
 * Staff permission catalogue (TypeScript mirror of `admin_permissions`).
 * The database function `has_permission()` is authoritative; this list is used
 * for typing, navigation visibility and server-side guard helpers.
 */
export const PERMISSIONS = [
  "dashboard.read",
  "customers.read",
  "customers.manage",
  "providers.read",
  "providers.manage",
  "verification.review",
  "documents.view",
  "categories.manage",
  "services.manage",
  "locations.manage",
  "bookings.read",
  "bookings.manage",
  "reviews.manage",
  "complaints.manage",
  "payments.read",
  "payments.manage",
  "promotions.manage",
  "notifications.manage",
  "reports.read",
  "reports.export",
  "settings.manage",
  "admins.manage",
  "audit_logs.read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const APP_ROLES = ["CUSTOMER", "PROVIDER", "MODERATOR", "ADMIN", "SUPER_ADMIN"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const STAFF_ROLES = [
  "MODERATOR",
  "ADMIN",
  "SUPER_ADMIN",
] as const satisfies readonly AppRole[];
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(role: AppRole): role is StaffRole {
  return (STAFF_ROLES as readonly AppRole[]).includes(role);
}

/**
 * Default role → permission mapping (docs/API_DESIGN.md §7). Seeded into
 * `admin_role_permissions`; SUPER_ADMINs can change it at runtime, so code must
 * not rely on this constant for authorisation decisions.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: PERMISSIONS.filter((p) => p !== "admins.manage" && p !== "settings.manage"),
  MODERATOR: [
    "dashboard.read",
    "customers.read",
    "providers.read",
    "bookings.read",
    "reviews.manage",
    "complaints.manage",
    "services.manage",
  ],
};

/** Pure check against an already-resolved permission set. */
export function hasPermission(granted: ReadonlySet<Permission>, required: Permission): boolean {
  return granted.has(required);
}
