import type { AppRole } from "./permissions";
import { isStaffRole } from "./permissions";

/** Landing page for a signed-in user, by role priority: staff > provider > customer. */
export function homePathForRoles(roles: readonly AppRole[]): string {
  if (roles.some(isStaffRole)) return "/admin/dashboard";
  if (roles.includes("PROVIDER")) return "/provider/dashboard";
  return "/customer/dashboard";
}

/**
 * Accepts only same-origin relative paths for post-login redirects, preventing
 * open redirects (e.g. `//evil.com`, `https://evil.com`, `/\\evil.com`).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(next) || next.length > 512) return null;
  try {
    const url = new URL(next, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}
