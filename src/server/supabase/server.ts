import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabasePublicConfig } from "@/config/env";
import type { Database } from "@/types/database.types";
import { hardenCookieOptions } from "./cookies";

/**
 * Per-request server client acting as the signed-in user (RLS enforced).
 * Use in Server Components, Server Actions and Route Handlers.
 */
export async function createSupabaseServerClient() {
  const { url, publishableKey } = getSupabasePublicConfig();
  // Session handling reads the clock; restrict it to real request-time rendering
  // (never runtime prefetch/prerender passes).
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, hardenCookieOptions(options));
          }
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // proxy.ts refreshes the session cookie on every request instead.
        }
      },
    },
  });
}

/** Anonymous client for public data that must not depend on the visitor's session. */
export function createSupabasePublicClient() {
  const { url, publishableKey } = getSupabasePublicConfig();
  return createServerClient<Database>(url, publishableKey, {
    cookies: { getAll: () => [], setAll: () => {} },
  });
}
