import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/*
 * Runs before every matched request:
 *  1. Assigns a correlation id (x-request-id) used in logs and audit entries.
 *  2. Refreshes the Supabase session cookie.
 *  3. Coarse route gating from verified JWT claims, for correct HTTP status codes.
 *
 * This is NOT the authorisation boundary: layouts, services and the database
 * re-check everything (docs/ARCHITECTURE.md §4).
 */

const STAFF_ROLES = new Set(["MODERATOR", "ADMIN", "SUPER_ADMIN"]);
const PROTECTED = /^\/(customer|provider|admin)(?:\/|$)/;
const ADMIN_PUBLIC = new Set(["/admin/login"]);

/**
 * Redirect on the exact host the browser used (request.url can report a
 * different hostname behind proxies/dev servers, and auth cookies are
 * host-scoped). Only same-site paths are ever passed in.
 */
function redirect(request: NextRequest, path: string) {
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(new URL(path, `${proto}://${host}`), 307);
}

function cookieOptions(options: Record<string, unknown> | undefined) {
  return {
    ...options,
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

export async function proxy(request: NextRequest) {
  const incomingId = request.headers.get("x-request-id");
  const requestId =
    incomingId && /^[A-Za-z0-9-]{8,64}$/.test(incomingId) ? incomingId : crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const path = request.nextUrl.pathname;
  const area = PROTECTED.exec(path)?.[1];

  if (!url || !key) {
    // Misconfigured deployment: never serve private areas.
    if (area) return new NextResponse("Service unavailable", { status: 503 });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request: { headers: requestHeaders } });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, cookieOptions(options));
        }
      },
    },
  });

  // Verifies the JWT (signature + expiry) and refreshes the session if needed.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { app_roles?: string[]; account_status?: string } | undefined;

  const withCookies = (res: NextResponse) => {
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie);
    res.headers.set("x-request-id", requestId);
    return res;
  };

  if (area && !(area === "admin" && ADMIN_PUBLIC.has(path))) {
    if (!claims) {
      const next = encodeURIComponent(path + request.nextUrl.search);
      return withCookies(redirect(request, `/login?next=${next}`));
    }
    const roles = claims.app_roles ?? [];
    if (area === "admin" && !roles.some((r) => STAFF_ROLES.has(r))) {
      // Do not reveal that the admin panel exists.
      return withCookies(
        NextResponse.rewrite(new URL("/__not-found", request.url), { status: 404 }),
      );
    }
    if (area === "customer" && !roles.includes("CUSTOMER")) {
      return withCookies(
        redirect(request, roles.includes("PROVIDER") ? "/provider/dashboard" : "/"),
      );
    }
    if (area === "provider" && !roles.includes("PROVIDER")) {
      return withCookies(
        redirect(request, roles.includes("CUSTOMER") ? "/customer/dashboard" : "/"),
      );
    }
  }

  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
