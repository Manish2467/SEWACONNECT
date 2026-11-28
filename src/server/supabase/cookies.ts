import "server-only";

type CookieOptions = Record<string, unknown>;

/**
 * Hardened options for Supabase auth cookies: HttpOnly (not readable by page
 * scripts, so an XSS bug cannot steal the session), SameSite=Lax (CSRF
 * defence), Secure in production. See docs/SECURITY.md §3.1.
 */
export function hardenCookieOptions(options: CookieOptions | undefined): CookieOptions {
  return {
    ...options,
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  };
}
