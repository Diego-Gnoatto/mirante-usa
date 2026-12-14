import type { Env } from "../types";

const localRateBuckets = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterSec: number;
}

export async function checkRateLimit(
  request: Request,
  tenantId: string,
  maxPerMinute: number,
  env: Env
): Promise<RateLimitResult> {
  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "127.0.0.1";

  const minuteBucket = Math.floor(Date.now() / 60_000);
  const key = `rl:${tenantId}:${ip}:${minuteBucket}`;
  const resetAfterSec = 60 - Math.floor((Date.now() % 60_000) / 1000);

  if (env.CHAT_SESSION_KV) {
    const raw = await env.CHAT_SESSION_KV.get(key);
    const current = raw ? Number(raw) : 0;
    if (current >= maxPerMinute) {
      return { allowed: false, remaining: 0, resetAfterSec };
    }
    const next = current + 1;
    await env.CHAT_SESSION_KV.put(key, String(next), { expirationTtl: 120 });
    return {
      allowed: true,
      remaining: Math.max(0, maxPerMinute - next),
      resetAfterSec,
    };
  }

  const now = Date.now();
  const existing = localRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    localRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return {
      allowed: true,
      remaining: Math.max(0, maxPerMinute - 1),
      resetAfterSec,
    };
  }

  if (existing.count >= maxPerMinute) {
    return { allowed: false, remaining: 0, resetAfterSec };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxPerMinute - existing.count),
    resetAfterSec,
  };
}
