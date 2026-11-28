"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/config/env";
import type { Database } from "@/types/database.types";

/**
 * Browser client (publishable key + the user's session). RLS applies.
 * Use sparingly: reads and mutations should normally go through server code.
 */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabasePublicConfig();
  return createBrowserClient<Database>(url, publishableKey);
}
