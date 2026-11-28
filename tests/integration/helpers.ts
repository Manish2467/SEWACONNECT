import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import pg from "pg";
import type { Database } from "@/types/database.types";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = process.env.SUPABASE_SECRET_KEY!;
export const DB_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export type Client = SupabaseClient<Database>;

export function anonClient(): Client {
  return createClient<Database>(SUPABASE_URL, PUBLISHABLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function adminClient(): Client {
  return createClient<Database>(SUPABASE_URL, SECRET, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function withDb<T>(fn: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = new pg.Client({ connectionString: DB_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

export const uniqueEmail = (prefix: string) => `${prefix}.${randomUUID().slice(0, 8)}@test.local`;
export const PASSWORD = "Integration-Test-1234";

/** Creates a confirmed user via the Admin API and returns a signed-in client. */
export async function createSignedInUser(
  role: "CUSTOMER" | "PROVIDER",
  meta: Record<string, unknown> = {},
): Promise<{ id: string; email: string; client: Client }> {
  const email = uniqueEmail(role.toLowerCase());
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: `Test ${role}`, signup_role: role, ...meta },
  });
  if (error) throw error;
  const client = anonClient();
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, email, client };
}

/** Next Sunday–Friday at the given Nepal hour, at least `days` days ahead. */
export function nepalSlot(
  days: number,
  hour: number,
  durationHours = 1,
): { start: string; end: string } {
  const nowNpt = new Date(Date.now() + (5 * 60 + 45) * 60_000);
  const d = new Date(
    Date.UTC(nowNpt.getUTCFullYear(), nowNpt.getUTCMonth(), nowNpt.getUTCDate() + days),
  );
  if (d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  const startUtc =
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, 0) - (5 * 60 + 45) * 60_000;
  return {
    start: new Date(startUtc).toISOString(),
    end: new Date(startUtc + durationHours * 3_600_000).toISOString(),
  };
}

/** Makes a provider approved and bookable (service, Kathmandu area, Sun–Fri 09–17). Uses SQL as the DB owner. */
export async function makeBookable(
  providerId: string,
): Promise<{ serviceId: string; localLevelId: number }> {
  return withDb(async (db) => {
    await db.query(
      `update public.provider_profiles set status = 'ACTIVE', approved_at = now(), photo_path = 'providers/' || id || '/p.webp' where id = $1`,
      [providerId],
    );
    const service = await db.query<{ id: string }>(
      `insert into public.provider_services (provider_id, category_id, title, pricing_type, price_amount)
       select $1, id, 'Integration service', 'FIXED', 1500 from public.service_categories where slug = 'plumber' returning id`,
      [providerId],
    );
    const ll = await db.query<{ id: number }>(
      `select id from public.local_levels where slug = 'kathmandu'`,
    );
    await db.query(
      `insert into public.provider_service_areas (provider_id, local_level_id) values ($1, $2)`,
      [providerId, ll.rows[0]!.id],
    );
    await db.query(
      `insert into public.provider_availability (provider_id, day_of_week, start_time, end_time)
       select $1, d, '09:00', '17:00' from generate_series(0, 5) d`,
      [providerId],
    );
    return { serviceId: service.rows[0]!.id, localLevelId: ll.rows[0]!.id };
  });
}
