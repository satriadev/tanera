import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import { env } from "@/lib/config/env";
import { logger } from "@/lib/logger";
import type { Database } from "@/types/database";

import { AI_FEATURE_DB } from "./usage";

/**
 * Tipe fitur AI — dipakai untuk pencatatan `ai_usage_logs`.
 * SPEC.md §10.7.
 */
export type AiFeature =
  | "plant-doctor"
  | "harvest-quality"
  | "barter-arbiter"
  | "logistics-advice"
  | "forum-assistant"
  | "listing-quality";

export type AiUsage = {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostIdr: number;
};

type AiCallResult<T> =
  | { ok: true; data: T; usage: AiUsage }
  | {
      ok: false;
      code: "RATE_LIMITED" | "TIMEOUT" | "SCHEMA_INVALID" | "PROVIDER_ERROR" | "DISABLED";
    };

/**
 * Rem darurat anggaran — SPEC.md §10.7. Fitur yang flag-nya dimatikan di
 * `/admin/flag` tidak memanggil model sama sekali. Flag gagal dibaca →
 * dianggap aktif: flag adalah rem, bukan prasyarat, dan kegagalan database
 * sudah menggagalkan alur lain lebih dulu.
 */
export async function isFeatureEnabled(
  feature: AiFeature,
  client: SupabaseClient<Database> | undefined,
): Promise<boolean> {
  try {
    const supabase =
      client ?? (await (await import("@/lib/supabase/server")).createClient());
    const { data } = await supabase
      .from("feature_flags")
      .select("enabled")
      .eq("key", `ai_${AI_FEATURE_DB[feature]}`)
      .maybeSingle();
    return data?.enabled !== false;
  } catch {
    return true;
  }
}

/**
 * Satu-satunya pintu masuk untuk semua pemanggilan AI di Tanera.
 *
 * Urutan: flag fitur → panggil → validasi keluaran → catat log.
 * Tidak pernah melempar — selalu mengembalikan nilai.
 * SPEC.md §10.1.
 */
export async function callAi<T>(opts: {
  feature: AiFeature;
  userId: string | null;
  prompt: string;
  images?: { mimeType: string; data: Uint8Array }[];
  schema: z.ZodType<T>;
  timeoutMs?: number;
  maxRetries?: number;
  temperature?: number;
  /**
   * Klien untuk mencatat `ai_usage_logs`. Bawaan: klien sesi pengguna.
   * Cron (tanpa sesi) wajib mengoper klien service role-nya.
   */
  client?: SupabaseClient<Database>;
}): Promise<AiCallResult<T>> {
  const startedAt = Date.now();

  if (!(await isFeatureEnabled(opts.feature, opts.client))) {
    logger.info("callAi: fitur dimatikan lewat feature_flags", { feature: opts.feature });
    return { ok: false, code: "DISABLED" };
  }

  const apiKey = env.server.GEMINI_API_KEY;
  const model = env.server.GEMINI_MODEL;

  // Non-produksi tanpa API key → gunakan mock bila tersedia di caller
  // Produksi tanpa API key → PROVIDER_ERROR
  if (!apiKey) {
    if (env.isProduction) {
      logger.error("callAi: GEMINI_API_KEY tidak tersedia di produksi", {
        feature: opts.feature,
      });
      return { ok: false, code: "PROVIDER_ERROR" };
    }
    // Di non-produksi, kembalikan PROVIDER_ERROR agar caller bisa pakai mock
    logger.warn("callAi: GEMINI_API_KEY tidak ada, kembalikan PROVIDER_ERROR ke caller", {
      feature: opts.feature,
    });
    return { ok: false, code: "PROVIDER_ERROR" };
  }

  const timeoutMs = opts.timeoutMs ?? 20_000;

  try {
    const { GoogleGenAI } = await import("@google/genai");
    const client = new GoogleGenAI({ apiKey });

    const parts: Array<{
      text?: string;
      inlineData?: { mimeType: string; data: string };
    }> = [];

    if (opts.images) {
      for (const img of opts.images) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: Buffer.from(img.data).toString("base64"),
          },
        });
      }
    }

    parts.push({ text: opts.prompt });

    // Timeout via AbortController
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let rawText: string;
    let usageMetadata: { promptTokenCount?: number; candidatesTokenCount?: number } = {};

    try {
      const response = await client.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          temperature: opts.temperature ?? 0.2,
          responseMimeType: "application/json",
          // Tanpa ini timeout hanya menandai, tidak membatalkan: panggilan yang
          // macet menggantung selamanya dan memblokir pemanggilnya.
          abortSignal: controller.signal,
        },
      });
      clearTimeout(timer);

      rawText = response.text ?? "";
      usageMetadata = response.usageMetadata ?? {};
    } catch (err) {
      clearTimeout(timer);
      if (controller.signal.aborted) {
        logger.warn("callAi: timeout", { feature: opts.feature, timeoutMs });
        await logUsage(
          opts.client,
          opts.feature,
          opts.userId,
          model,
          {},
          Date.now() - startedAt,
          false,
          "TIMEOUT",
        );
        return { ok: false, code: "TIMEOUT" };
      }
      throw err;
    }

    const latencyMs = Date.now() - startedAt;

    // Parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      logger.warn("callAi: respons bukan JSON valid", {
        feature: opts.feature,
        rawText: rawText.slice(0, 200),
      });
      await logUsage(
        opts.client,
        opts.feature,
        opts.userId,
        model,
        usageMetadata,
        latencyMs,
        false,
        "SCHEMA_INVALID",
      );
      return { ok: false, code: "SCHEMA_INVALID" };
    }

    // Validasi Zod
    const validated = opts.schema.safeParse(parsed);
    if (!validated.success) {
      logger.warn("callAi: keluaran gagal validasi Zod", {
        feature: opts.feature,
        issues: validated.error.issues.slice(0, 5),
      });
      await logUsage(
        opts.client,
        opts.feature,
        opts.userId,
        model,
        usageMetadata,
        latencyMs,
        false,
        "SCHEMA_INVALID",
      );
      return { ok: false, code: "SCHEMA_INVALID" };
    }

    const inputTokens = usageMetadata.promptTokenCount ?? 0;
    const outputTokens = usageMetadata.candidatesTokenCount ?? 0;
    // Estimasi kasar: ~Rp 0.1 per 1000 token (placeholder sampai ada tarif resmi)
    const estimatedCostIdr = Math.round(((inputTokens + outputTokens) / 1000) * 100);

    const usage: AiUsage = { inputTokens, outputTokens, latencyMs, estimatedCostIdr };

    await logUsage(
      opts.client,
      opts.feature,
      opts.userId,
      model,
      usageMetadata,
      latencyMs,
      true,
      null,
    );

    return { ok: true, data: validated.data, usage };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    logger.error("callAi: error tak terduga", {
      feature: opts.feature,
      error: err instanceof Error ? err.message : String(err),
    });
    await logUsage(
      opts.client,
      opts.feature,
      opts.userId,
      model,
      {},
      latencyMs,
      false,
      "PROVIDER_ERROR",
    );
    return { ok: false, code: "PROVIDER_ERROR" };
  }
}

async function logUsage(
  client: SupabaseClient<Database> | undefined,
  feature: AiFeature,
  userId: string | null,
  model: string,
  usageMetadata: { promptTokenCount?: number; candidatesTokenCount?: number },
  latencyMs: number,
  ok: boolean,
  errorCode: string | null,
): Promise<void> {
  const inputTokens = usageMetadata.promptTokenCount ?? 0;
  const outputTokens = usageMetadata.candidatesTokenCount ?? 0;
  try {
    const supabase =
      client ?? (await (await import("@/lib/supabase/server")).createClient());
    // `record_ai_usage()` mengambil user_id dari sesi; argumen `p_user_id`
    // hanya dihormati untuk service role (cron).
    const { error } = await supabase.rpc("record_ai_usage", {
      p_feature: AI_FEATURE_DB[feature],
      p_model: model,
      p_input_tokens: inputTokens,
      p_output_tokens: outputTokens,
      p_latency_ms: latencyMs,
      p_estimated_cost_idr: Math.round(((inputTokens + outputTokens) / 1000) * 100),
      p_ok: ok,
      p_error_code: errorCode ?? undefined,
      p_user_id: userId ?? undefined,
      // Prompt dan gambar TIDAK disimpan — hanya metrik. SPEC.md §10.7.
    });
    if (error)
      logger.warn("callAi: gagal mencatat ai_usage_logs", { feature, code: error.code });
  } catch {
    // Kegagalan pencatatan tidak boleh melempar — hanya catat ke logger.
    logger.warn("callAi: gagal mencatat ke ai_usage_logs", { feature });
  }
}
