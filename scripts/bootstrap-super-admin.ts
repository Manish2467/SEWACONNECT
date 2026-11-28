/**
 * One-time creation of the first SUPER_ADMIN (docs/BOOTSTRAP.md).
 *
 *   pnpm bootstrap:super-admin --email owner@example.com
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SITE_URL in
 * the environment (e.g. .env.local). The database function refuses to run if any
 * SUPER_ADMIN already exists. No password is ever set by this script: the person
 * receives an invitation email, chooses their own password, then must enrol an
 * authenticator app (MFA) before the admin panel opens.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";

async function main() {
  const { values } = parseArgs({ options: { email: { type: "string" } } });
  const email = values.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: pnpm bootstrap:super-admin --email person@example.com");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url || !secret || !site) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SITE_URL.");
  }

  const admin = createClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Refuse early so no invitation is sent when bootstrap is no longer allowed.
  // (The database function re-checks this atomically.)
  const existing = await admin
    .from("user_roles")
    .select("user_id", { count: "exact", head: true })
    .eq("role", "SUPER_ADMIN");
  if (existing.error)
    throw new Error(`Could not check existing administrators: ${existing.error.message}`);
  if ((existing.count ?? 0) > 0) {
    throw new Error(
      "A SUPER_ADMIN already exists. Further staff must be invited from the admin panel.",
    );
  }

  // Find an existing account by email (paginated), or invite a new one.
  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 200) break;
  }

  if (!userId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/auth/callback`,
      data: { full_name: email.split("@")[0], signup_role: "CUSTOMER" },
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Invitation email sent to ${email}.`);
  } else {
    console.log(`Using existing account for ${email}.`);
  }

  const requestId = `bootstrap-${randomUUID()}`;
  const { error } = await admin.rpc("bootstrap_super_admin", {
    p_user_id: userId,
    p_request_id: requestId,
  });
  if (error) {
    if (error.message.includes("SC:SUPER_ADMIN_EXISTS")) {
      throw new Error(
        "A SUPER_ADMIN already exists. Further staff must be invited from the admin panel.",
      );
    }
    throw new Error(`Bootstrap failed: ${error.message}`);
  }

  console.log("SUPER_ADMIN granted (audited). Next steps for the new administrator:");
  console.log(
    "  1. Accept the invitation email and choose a password (existing accounts: log in).",
  );
  console.log(`  2. Sign in at ${site}/admin/login and set up an authenticator app when prompted.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
