import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { Database } from "@/types/database";

import type { AiFeature } from "./call";

/**
 * Pembatasan laju AI — SPEC.md §9.10.
 *
 * Kuota dihitung dan dipesan di Postgres (`consume_ai_quota()`, migrasi
 * `20261004000900_ai_usage.sql`): berlaku lintas instance, atomik per
 * pengguna + fitur, tanpa layanan tambahan. GAGAL TERTUTUP — fungsi gagal
 * atau tanpa pengguna berarti AI tidak dipanggil.
 */

/** Nama fitur di kode → nama di `ai_usage_logs` / kuota. */
export const AI_FEATURE_DB: Record<AiFeature, string> = {
  "plant-doctor": "plant_doctor",
  // Dua mode Plant Doctor berbagi satu kuota.
  "harvest-quality": "plant_doctor",
  "barter-arbiter": "barter_arbiter",
  "logistics-advice": "logistics_advice",
  "forum-assistant": "forum_assistant",
  "listing-quality": "listing_quality",
};

const RATE_LIMIT_CONFIG: Record<AiFeature, { hourly: number; daily: number }> = {
  "plant-doctor": { hourly: 20, daily: 60 },
  "harvest-quality": { hourly: 20, daily: 60 },
  "barter-arbiter": { hourly: 60, daily: 200 },
  "logistics-advice": { hourly: 60, daily: 200 },
  "forum-assistant": { hourly: 60, daily: 200 },
  "listing-quality": { hourly: 30, daily: 100 },
};

type RateLimitResult =
  { allowed: true } | { allowed: false; reason: "RATE_LIMITED" | "LIMITER_DOWN" };

/**
 * Pesan satu kuota untuk `userId` pada `feature` (jendela jam dan hari
 * sekaligus). Tanpa `client`, dipakai klien sesi — `user_id` diambil dari
 * sesi oleh database. Cron mengoper klien service role-nya.
 */
export async function checkRateLimit(
  feature: AiFeature,
  opts: { userId: string; client?: SupabaseClient<Database> },
): Promise<RateLimitResult> {
  const config = RATE_LIMIT_CONFIG[feature];
  try {
    const supabase =
      opts.client ?? (await (await import("@/lib/supabase/server")).createClient());
    const { data, error } = await supabase.rpc(
      "consume_ai_quota" as never,
      {
        p_feature: AI_FEATURE_DB[feature],
        p_hourly: config.hourly,
        p_daily: config.daily,
        p_user_id: opts.userId,
      } as never,
    );
    if (error) {
      logger.error("checkRateLimit: pembatas tidak tersedia — tolak", {
        feature,
        code: error.code,
      });
      return { allowed: false, reason: "LIMITER_DOWN" };
    }
    return data === true ? { allowed: true } : { allowed: false, reason: "RATE_LIMITED" };
  } catch {
    return { allowed: false, reason: "LIMITER_DOWN" };
  }
}
