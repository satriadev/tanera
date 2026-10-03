import "server-only";

import { logger } from "@/lib/logger";
import { env } from "@/lib/config/env";
import type { AiFeature } from "./call";

/**
 * Helper rate limiting untuk endpoint AI.
 *
 * TODO(Juli): Ganti implementasi ini dengan Upstash Ratelimit saat
 * UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN tersedia.
 *
 * Implementasi sekarang: in-memory store (tidak persisten antar-request di
 * produksi). Cocok hanya untuk pengembangan lokal — di produksi tanpa
 * Upstash, rate limit TIDAK bekerja, dan SPEC.md §9.10 mengharuskan
 * "gagal tertutup" (tolak permintaan) bila limiter mati.
 */

type RateLimitConfig = {
  hourly: number;
  daily: number;
};

const RATE_LIMIT_CONFIG: Record<string, RateLimitConfig> = {
  "plant-doctor": { hourly: 20, daily: 60 },
  "harvest-quality": { hourly: 20, daily: 60 },
  "barter-arbiter": { hourly: 60, daily: 200 },
  "logistics-advice": { hourly: 60, daily: 200 },
  "forum-assistant": { hourly: 60, daily: 200 },
  "listing-quality": { hourly: 30, daily: 100 },
};

// In-memory fallback — tidak persisten, hanya untuk dev
const memoryStore = new Map<string, { count: number; resetAt: number }>();

type RateLimitResult =
  { allowed: true } | { allowed: false; reason: "RATE_LIMITED" | "LIMITER_DOWN" };

/**
 * Periksa rate limit untuk kombinasi fitur + pengguna.
 *
 * @param feature - Fitur AI yang dipanggil
 * @param userId - ID pengguna (wajib; endpoint AI selalu memerlukan auth)
 * @param window - "hourly" atau "daily"
 */
export async function checkRateLimit(
  feature: AiFeature,
  userId: string,
  window: "hourly" | "daily" = "hourly",
): Promise<RateLimitResult> {
  const config = RATE_LIMIT_CONFIG[feature];
  if (!config) {
    logger.warn("checkRateLimit: fitur tidak dikenal, tolak demi keamanan", { feature });
    return { allowed: false, reason: "LIMITER_DOWN" };
  }

  const limit = window === "hourly" ? config.hourly : config.daily;
  const windowMs = window === "hourly" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

  // Fallback in-memory untuk pengembangan (TODO(Juli): integrasikan Upstash saat dependensi dipasang)

  // Fallback in-memory untuk pengembangan
  if (env.isProduction) {
    // Di produksi tanpa Upstash, tolak semua (gagal tertutup)
    logger.error(
      "checkRateLimit: Upstash tidak dikonfigurasi di produksi — tolak permintaan",
      {
        feature,
      },
    );
    return { allowed: false, reason: "LIMITER_DOWN" };
  }

  // In-memory (dev only)
  const key = `${feature}:${userId}:${window}`;
  const now = Date.now();
  const entry = memoryStore.get(key);

  if (!entry || now > entry.resetAt) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (entry.count >= limit) {
    return { allowed: false, reason: "RATE_LIMITED" };
  }

  entry.count += 1;
  return { allowed: true };
}
