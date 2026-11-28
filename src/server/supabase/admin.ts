import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/config/env";
import { getServerEnv } from "@/config/env.server";
import type { Database } from "@/types/database.types";

/**
 * SERVICE-ROLE CLIENT: BYPASSES ROW-LEVEL SECURITY.
 *
 * Only allowlisted server modules may import this (enforced by ESLint; see
 * eslint.config.mjs). Every caller must authorise the action itself first.
 * Current allowlist: auth/session revocation, storage signing/uploads,
 * outbox worker, bootstrap script.
 */
export function createSupabaseAdminClient() {
  const { url } = getSupabasePublicConfig();
  return createClient<Database>(url, getServerEnv().SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
