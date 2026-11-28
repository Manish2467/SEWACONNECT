import { describe, expect, it } from "vitest";
import { adminNav } from "@/config/navigation";
import { navGroupsFor } from "@/components/dashboard/areas";
import {
  APP_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  hasPermission,
  isStaffRole,
} from "@/lib/auth/permissions";

describe("default role permissions", () => {
  it("gives SUPER_ADMIN every permission", () => {
    expect([...DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN].sort()).toEqual([...PERMISSIONS].sort());
  });

  it("does not let ADMIN manage staff or platform settings", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.ADMIN).not.toContain("admins.manage");
    expect(DEFAULT_ROLE_PERMISSIONS.ADMIN).not.toContain("settings.manage");
  });

  it("limits MODERATOR to moderation modules", () => {
    const moderator = new Set(DEFAULT_ROLE_PERMISSIONS.MODERATOR);
    for (const forbidden of [
      "admins.manage",
      "settings.manage",
      "verification.review",
      "documents.view",
      "payments.manage",
      "reports.export",
      "audit_logs.read",
      "customers.manage",
      "providers.manage",
    ] as const) {
      expect(hasPermission(moderator, forbidden)).toBe(false);
    }
    expect(hasPermission(moderator, "complaints.manage")).toBe(true);
  });

  it("only treats staff roles as staff", () => {
    expect(APP_ROLES.filter(isStaffRole)).toEqual(["MODERATOR", "ADMIN", "SUPER_ADMIN"]);
  });
});

describe("admin navigation", () => {
  it("has exactly the 17 modules from the brief, each guarded by a known permission", () => {
    const items = adminNav.flatMap((g) => g.items);
    expect(items).toHaveLength(17);
    for (const item of items) expect(PERMISSIONS).toContain(item.permission);
    expect(new Set(items.map((i) => i.href)).size).toBe(17);
  });

  it("hides modules the staff member lacks permission for", () => {
    const visible = navGroupsFor("admin", DEFAULT_ROLE_PERMISSIONS.MODERATOR)
      .flatMap((g) => g.items)
      .map((i) => i.href);
    expect(visible).toContain("/admin/complaints");
    expect(visible).not.toContain("/admin/admin-users");
    expect(visible).not.toContain("/admin/settings");
    expect(visible).not.toContain("/admin/verifications");
  });

  it("shows nothing to a user with no permissions", () => {
    expect(navGroupsFor("admin", [])).toEqual([]);
  });
});
