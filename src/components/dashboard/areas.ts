import { adminNav, customerNav, providerNav, type NavItem } from "@/config/navigation";
import type { Permission } from "@/lib/auth/permissions";

export type DashboardArea = "customer" | "provider" | "admin";

export type NavGroup = { groupKey?: string; items: NavItem[] };

/**
 * Navigation for a dashboard area. For admin, modules the user lacks permission
 * for are hidden. This is cosmetic: every admin page and API re-checks the
 * permission on the server and in the database.
 */
export function navGroupsFor(
  area: DashboardArea,
  permissions: readonly Permission[] = [],
): NavGroup[] {
  if (area === "customer") return [{ items: customerNav }];
  if (area === "provider") return [{ items: providerNav }];
  const granted = new Set(permissions);
  return adminNav
    .map((group) => ({
      groupKey: group.groupKey,
      items: group.items.filter((item) => granted.has(item.permission)),
    }))
    .filter((group) => group.items.length > 0);
}

export const homeHref: Record<DashboardArea, string> = {
  customer: "/customer/dashboard",
  provider: "/provider/dashboard",
  admin: "/admin/dashboard",
};

export const notificationsHref: Record<DashboardArea, string> = {
  customer: "/customer/notifications",
  provider: "/provider/notifications",
  admin: "/admin/notifications",
};
