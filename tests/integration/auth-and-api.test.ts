import { describe, expect, it } from "vitest";
import { anonClient, createSignedInUser, PASSWORD, uniqueEmail, withDb } from "./helpers";

describe("signup via the real Auth API", () => {
  it("S6: ignores staff roles requested in signup metadata", async () => {
    const { id, client } = await createSignedInUser("CUSTOMER", { signup_role: "SUPER_ADMIN" });
    const { data } = await client.rpc("my_roles");
    expect(data).toEqual(["CUSTOMER"]);
    const roles = await withDb((db) =>
      db.query("select role from public.user_roles where user_id = $1", [id]),
    );
    expect(roles.rows.map((r) => r.role)).toEqual(["CUSTOMER"]);
  });

  it("requires email confirmation before sign-in", async () => {
    const email = uniqueEmail("unconfirmed");
    const supabase = anonClient();
    const signUp = await supabase.auth.signUp({
      email,
      password: PASSWORD,
      options: { data: { full_name: "No Confirm" } },
    });
    expect(signUp.error).toBeNull();
    expect(signUp.data.session).toBeNull();
    const signIn = await supabase.auth.signInWithPassword({ email, password: PASSWORD });
    expect(signIn.error?.code).toBe("email_not_confirmed");
  });

  it("puts roles in the access token via the custom claims hook", async () => {
    const { client } = await createSignedInUser("PROVIDER");
    const { data } = await client.auth.getClaims();
    expect(data?.claims.app_roles).toEqual(["PROVIDER"]);
    expect(data?.claims.account_status).toBe("ACTIVE");
  });

  it("S6: a user cannot write their own roles or status through the REST API", async () => {
    const { id, client } = await createSignedInUser("CUSTOMER");
    const insert = await client.from("user_roles").insert({ user_id: id, role: "ADMIN" });
    expect(insert.error?.code).toBe("42501");
    const update = await client
      .from("profiles")
      .update({ status: "ACTIVE" } as never)
      .eq("id", id);
    expect(update.error?.code).toBe("42501");
  });
});

describe("S7: public API exposes no private data", () => {
  const anon = anonClient();

  it.each([
    "profiles",
    "verification_applications",
    "verification_documents",
    "bookings",
    "booking_private_details",
    "admin_audit_logs",
    "notifications",
    "user_roles",
    "customer_addresses",
    "notification_outbox",
  ] as const)("anon cannot read %s", async (table) => {
    const { data, error } = await anon.from(table).select("*").limit(1);
    // Either no privilege at all, or RLS returns nothing.
    expect(error?.code === "42501" || (data ?? []).length === 0).toBe(true);
  });

  it("public provider data contains only ACTIVE providers and no contact fields", async () => {
    const { data, error } = await anon.from("provider_profiles").select("*");
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    for (const row of data!) {
      expect(row.status).toBe("ACTIVE");
      const keys = Object.keys(row).join(",");
      expect(keys).not.toMatch(/email|phone|address|id_number|storage/);
    }
  });

  it("anonymous storage listing of verification documents returns nothing", async () => {
    const { data } = await anon.storage.from("verification-documents").list();
    expect(data ?? []).toEqual([]);
  });

  it("anon cannot call privileged RPCs", async () => {
    const { error } = await anon.rpc("admin_set_role", {
      p_user_id: "00000000-0000-0000-0000-000000000000",
      p_role: "ADMIN",
      p_grant: true,
      p_reason: "anonymous escalation attempt",
    });
    expect(error?.code).toBe("42501");
  });
});

describe("S7: public discovery API", () => {
  const anon = anonClient();
  const PRIVATE = /email|phone|address|contact|customer_id|id_number|storage|full_name/;

  it("search_providers returns only public card fields", async () => {
    const { data, error } = await anon.rpc("search_providers", { p_limit: 50 });
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    for (const row of data!) expect(Object.keys(row).join(",")).not.toMatch(PRIVATE);
  });

  it("public_provider_reviews masks reviewer identity", async () => {
    const { data: providers } = await anon.rpc("search_providers", {
      p_sort: "REVIEWS",
      p_limit: 1,
    });
    const { data, error } = await anon.rpc("public_provider_reviews", {
      p_provider_id: providers![0]!.id,
    });
    expect(error).toBeNull();
    for (const row of data!) {
      expect(Object.keys(row).join(",")).not.toMatch(PRIVATE);
      expect(row.reviewer_name).toMatch(/^\S+( \S\.)?$/); // first name + optional initial
    }
  });

  it("rejects oversized pages", async () => {
    const { data } = await anon.rpc("search_providers", { p_limit: 10_000 });
    expect(data!.length).toBeLessThanOrEqual(50);
  });
});
