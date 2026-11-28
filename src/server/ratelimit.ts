import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { logger } from "./logger";

/**
 * Fixed-window rate limiter (docs/SECURITY.md §3.6, decision D-6).
 * Uses Upstash Redis (REST) when configured; otherwise an in-memory store,
 * which is only suitable for development. Supabase Auth applies its own
 * per-IP limits in addition to these.
 */
type Rule = { limit: number; windowSeconds: number };

export const RATE_LIMITS = {
  signIn: { limit: 5, windowSeconds: 15 * 60 },
  signUp: { limit: 5, windowSeconds: 60 * 60 },
  passwordReset: { limit: 5, windowSeconds: 15 * 60 },
  mfaVerify: { limit: 10, windowSeconds: 15 * 60 },
  contact: { limit: 3, windowSeconds: 60 * 60 },
} as const satisfies Record<string, Rule>;

const memory = new Map<string, { count: number; resetAt: number }>();
let warnedNoStore = false;

async function incrementUpstash(key: string, windowSeconds: number): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, String(windowSeconds), "NX"],
    ]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Rate limit store error ${res.status}`);
  const body = (await res.json()) as [{ result: number }, unknown];
  return body[0].result;
}

function incrementMemory(key: string, windowSeconds: number): number {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function hashIdentifier(value: string): string {
  const salt = process.env.IP_HASH_SALT ?? "development-only-salt";
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Returns true if the action is allowed. Fails open (logged) if the store is unreachable. */
export async function checkRateLimit(
  name: keyof typeof RATE_LIMITS,
  identifier: string,
): Promise<boolean> {
  const rule: Rule = RATE_LIMITS[name];
  const key = `rl:${name}:${hashIdentifier(identifier)}`;
  try {
    const remote = await incrementUpstash(key, rule.windowSeconds);
    if (remote !== null) return remote <= rule.limit;
    if (process.env.NODE_ENV === "production" && !warnedNoStore) {
      warnedNoStore = true;
      logger.warn(
        { event: "ratelimit.no_store" },
        "Rate limiting is using in-memory storage in production",
      );
    }
    return incrementMemory(key, rule.windowSeconds) <= rule.limit;
  } catch (error) {
    logger.error(
      { event: "ratelimit.error", err: error },
      "Rate limit check failed; allowing request",
    );
    return true;
  }
}
