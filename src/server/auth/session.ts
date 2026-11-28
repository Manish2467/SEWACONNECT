import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { AccountStatus } from "@/lib/domain/status";
import {
  APP_ROLES,
  PERMISSIONS,
  isStaffRole,
  type AppRole,
  type Permission,
} from "@/lib/auth/permissions";
import { homePathForRoles } from "@/lib/auth/redirects";
import { createSupabaseServerClient } from "@/server/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  status: AccountStatus;
  roles: AppRole[];
  aal: "aal1" | "aal2";
  /** True when the user has a verified MFA factor (so AAL2 is attainable). */
  hasMfaFactor: boolean;
};

/**
 * The signed-in user, verified with the Auth server (never trusted from the
 * cookie alone) and loaded from the database. Cached per request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) return null;

  const [profileRes, rolesRes, aalRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, status, email")
      .eq("id", auth.user.id)
      .maybeSingle(),
    supabase.rpc("my_roles"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (!profileRes.data) return null;

  const roles = ((rolesRes.data ?? []) as string[]).filter((r): r is AppRole =>
    (APP_ROLES as readonly string[]).includes(r),
  );

  return {
    id: auth.user.id,
    email: profileRes.data.email,
    fullName: profileRes.data.full_name,
    status: profileRes.data.status,
    roles,
    aal: aalRes.data?.currentLevel === "aal2" ? "aal2" : "aal1",
    hasMfaFactor: aalRes.data?.nextLevel === "aal2",
  };
});

/** Requires a signed-in, ACTIVE account. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  if (user.status !== "ACTIVE") redirect("/account-status");
  return user;
}

/** Requires a role; users without it are sent to their own home area. */
export async function requireRole(
  role: "CUSTOMER" | "PROVIDER",
  nextPath?: string,
): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!user.roles.includes(role)) redirect(homePathForRoles(user.roles));
  return user;
}

export type StaffContext = SessionUser & { permissions: Permission[] };

/**
 * Requires a staff member with an MFA (AAL2) session. Non-staff get a 404 so
 * the admin panel's existence is not revealed. Optionally requires a permission.
 */
export async function requireStaff(
  options: { permission?: Permission; nextPath?: string } = {},
): Promise<StaffContext> {
  const user = await requireUser(options.nextPath ?? "/admin/dashboard");
  if (!user.roles.some(isStaffRole)) notFound();
  if (user.aal !== "aal2") redirect("/admin/mfa");

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_permissions");
  const permissions = ((data ?? []) as string[]).filter((p): p is Permission =>
    (PERMISSIONS as readonly string[]).includes(p),
  );
  if (options.permission && !permissions.includes(options.permission)) notFound();
  return { ...user, permissions };
}
