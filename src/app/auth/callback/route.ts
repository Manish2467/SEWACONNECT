import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "@/config/env";
import { APP_ROLES, type AppRole } from "@/lib/auth/permissions";
import { homePathForRoles } from "@/lib/auth/redirects";
import { hardenCookieOptions } from "@/server/supabase/cookies";
import type { Database } from "@/types/database.types";

const OTP_TYPES = new Set<EmailOtpType>(["email", "signup", "recovery", "invite", "email_change"]);

/**
 * Completes email links: confirmation, password recovery, invitations and
 * email changes. Supports token_hash links (our templates) and PKCE codes.
 * Session cookies are written directly onto the redirect response.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const { url, publishableKey } = getSupabasePublicConfig();
  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          pending.push({ name, value, options: hardenCookieOptions(options) });
        }
      },
    },
  });

  let ok = false;
  if (tokenHash && type && OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  let target = "/login?error=link_invalid";
  if (ok) {
    if (type === "recovery" || type === "invite") {
      target = "/reset-password";
    } else {
      const { data } = await supabase.rpc("my_roles");
      const roles = ((data ?? []) as string[]).filter((r): r is AppRole =>
        (APP_ROLES as readonly string[]).includes(r),
      );
      target = homePathForRoles(roles);
    }
  }

  // Relative Location: stays on the exact host the browser used (cookies are host-scoped).
  const response = new NextResponse(null, { status: 303, headers: { Location: target } });
  for (const { name, value, options } of pending) response.cookies.set(name, value, options);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
