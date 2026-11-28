import "server-only";
import { z } from "zod";

/**
 * Server-only environment. Parsed lazily so that modules which do not need a
 * given secret (e.g. static pages at build time) don't fail without it.
 * Never prefix these with NEXT_PUBLIC_.
 */
export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Secret (service role) key. Bypasses RLS; used only by allowlisted server modules.
  SUPABASE_SECRET_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(32),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  SENTRY_DSN: z.url().optional(),
  IP_HASH_SALT: z.string().min(16),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    // Message lists variable names only, never values.
    throw new Error(`Invalid server environment variables:\n${z.prettifyError(result.error)}`);
  }
  cached = result.data;
  return cached;
}
