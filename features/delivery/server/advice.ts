import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { barterTermsSchema, saleTermsSchema } from "@/features/agreement";
import { callAi } from "@/lib/ai/call";
import { buildLogisticsAdvicePrompt } from "@/lib/ai/prompts/logisticsAdvice";
import { logisticsAdviceSchema, type LogisticsAdviceOutput } from "@/lib/ai/schemas";
import { checkRateLimit } from "@/lib/ai/usage";
import { env } from "@/lib/config/env";
import { GENERIC_LOGISTICS_ADVICE } from "@/lib/copy";
import {
  forecastAt,
  getHourlyForecast,
  type ForecastPoint,
} from "@/lib/integrations/weather";
import { logger } from "@/lib/logger";
import type { Database, Enums, Json } from "@/types/database";

/**
 * Pipeline Saran Logistik AI — LOG-04 sampai LOG-07, LOG-09, SPEC.md §9.4.
 *
 *   masukan (`logistics_advice_input`, titik ter-snap + kode adm4)
 *   → prakiraan asal & tujuan (BMKG → Open-Meteo → null, cache 60 menit)
 *   → simpan snapshot cuaca pengantaran
 *   → rate limit → AI (Gemini) → validasi keluaran
 *   → simpan `logistics_advices` → notifikasi
 *
 * Dipanggil HANYA dari `app/api/cron/logistics-advice` dengan klien service
 * role (tabel saran dan cache tidak punya izin tulis untuk pengguna).
 * Tidak pernah melempar: kegagalan cuaca berarti saran tanpa cuaca, kegagalan
 * AI berarti saran umum dari `lib/copy.ts` (SPEC.md §9.10). Perubahan tahap
 * pengantaran sudah terjadi sebelum fungsi ini dipanggil, jadi tidak ada
 * jalur yang membuatnya gagal.
 */

export type AdviceOutcome = "created" | "skipped" | "failed";

type AdviceInput = {
  delivery_id: string;
  transaction_id: string;
  direction: Enums<"delivery_direction">;
  method: Enums<"delivery_method">;
  status: Enums<"delivery_status">;
  distance_m: number | null;
  scheduled_at: string | null;
  origin_lat: number | null;
  origin_lng: number | null;
  destination_lat: number | null;
  destination_lng: number | null;
  origin_adm4: string | null;
  destination_adm4: string | null;
  sender_id: string;
  receiver_id: string;
  has_advice: boolean;
};

type Supabase = SupabaseClient<Database>;

const PROVIDER_LABEL: Record<string, string> = { bmkg: "BMKG", open_meteo: "Open-Meteo" };

/** Pengantaran yang belum punya saran — jaring pengaman harian. */
export async function listDeliveriesNeedingAdvice(supabase: Supabase): Promise<string[]> {
  const { data, error } = await supabase.rpc(
    "logistics_advice_pending" as never,
    {
      p_limit: 20,
    } as never,
  );
  if (error) {
    logger.error("logistics.pending gagal", { code: error.code });
    return [];
  }
  return (data as string[] | null) ?? [];
}

async function itemsFor(supabase: Supabase, transactionId: string, direction: string) {
  const { data: tx } = await supabase
    .from("transactions")
    .select("type, current_agreement_id")
    .eq("id", transactionId)
    .maybeSingle();
  if (!tx?.current_agreement_id) return [];
  const { data: agreement } = await supabase
    .from("agreements")
    .select("terms")
    .eq("id", tx.current_agreement_id)
    .maybeSingle();
  if (!agreement) return [];

  if (tx.type === "sale") {
    const terms = saleTermsSchema.safeParse(agreement.terms);
    return terms.success
      ? [
          {
            name: terms.data.itemName,
            quantity: terms.data.quantity,
            unit: terms.data.unit,
          },
        ]
      : [];
  }
  const terms = barterTermsSchema.safeParse(agreement.terms);
  if (!terms.success) return [];
  const side =
    direction === "supplier_to_buyer" ? terms.data.supplierSide : terms.data.buyerSide;
  return side.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
  }));
}

async function forecastFor(
  supabase: Supabase,
  lat: number | null,
  lng: number | null,
  adm4: string | null,
  at: Date,
): Promise<{ point: ForecastPoint; provider: string } | null> {
  if (lat === null || lng === null) return null;
  const hourly = await getHourlyForecast(supabase, { point: { lat, lng }, adm4 });
  const point = hourly ? forecastAt(hourly, at) : null;
  return hourly && point ? { point, provider: hourly.provider } : null;
}

/** Saran dari AI, atau `null` bila rate limit habis / AI gagal. */
async function adviseWithAi(
  input: AdviceInput,
  items: { name: string; quantity: number; unit: string }[],
  forecast: {
    origin: ForecastPoint | null;
    destination: ForecastPoint | null;
    provider: string | null;
    fetchedAt: string | null;
  },
): Promise<LogisticsAdviceOutput | null> {
  const [hourly, daily] = await Promise.all([
    checkRateLimit("logistics-advice", input.sender_id, "hourly"),
    checkRateLimit("logistics-advice", input.sender_id, "daily"),
  ]);
  if (!hourly.allowed || !daily.allowed) return null;
  if (!env.server.GEMINI_API_KEY) return null;

  const result = await callAi({
    feature: "logistics-advice",
    userId: input.sender_id,
    prompt: buildLogisticsAdvicePrompt({
      method: input.method,
      distanceMeters: input.distance_m,
      scheduledAt: input.scheduled_at,
      items,
      forecast,
    }),
    schema: logisticsAdviceSchema,
    timeoutMs: 12_000,
    temperature: 0.3,
  });
  return result.ok ? result.data : null;
}

export async function generateLogisticsAdvice(
  supabase: Supabase,
  deliveryId: string,
): Promise<AdviceOutcome> {
  const { data, error } = await supabase.rpc(
    "logistics_advice_input" as never,
    {
      p_delivery_id: deliveryId,
    } as never,
  );
  const input = ((data as AdviceInput[] | null) ?? [])[0];
  if (error || !input) {
    if (error) logger.error("logistics.input gagal", { code: error.code });
    return error ? "failed" : "skipped";
  }
  // Satu saran per pengantaran, dibuat saat masuk `Diproses` (LOG-05).
  if (input.has_advice || !["preparing", "in_transit"].includes(input.status)) {
    return "skipped";
  }

  const scheduled = input.scheduled_at ? new Date(input.scheduled_at) : null;
  const at = scheduled && scheduled.getTime() > Date.now() ? scheduled : new Date();
  const [items, origin, destination] = await Promise.all([
    itemsFor(supabase, input.transaction_id, input.direction),
    forecastFor(supabase, input.origin_lat, input.origin_lng, input.origin_adm4, at),
    // Ambil sendiri: barang tidak bepergian dengan pengirim, cukup cuaca asal.
    input.method === "buyer_pickup"
      ? Promise.resolve(null)
      : forecastFor(
          supabase,
          input.destination_lat,
          input.destination_lng,
          input.destination_adm4,
          at,
        ),
  ]);

  // Snapshot cuaca milik pengantaran ini — sumber baris "Berdasarkan
  // prakiraan …" di UI (LOG-06).
  let snapshotId: string | null = null;
  const provider = origin?.provider ?? destination?.provider ?? null;
  const fetchedAt = new Date().toISOString();
  if (provider) {
    const { data: snapshot, error: snapshotError } = await supabase
      .from("weather_snapshots")
      .insert({
        delivery_id: input.delivery_id,
        grid_cell: `delivery:${input.delivery_id}`,
        provider,
        forecast: {
          origin: origin?.point ?? null,
          destination: destination?.point ?? null,
        } as unknown as Json,
        valid_from: new Date(at.getTime() - 90 * 60_000).toISOString(),
        valid_to: new Date(at.getTime() + 90 * 60_000).toISOString(),
      })
      .select("id")
      .single();
    if (snapshotError)
      logger.warn("logistics.snapshot gagal", { code: snapshotError.code });
    snapshotId = snapshot?.id ?? null;
  }

  const ai = await adviseWithAi(input, items, {
    origin: origin?.point ?? null,
    destination: destination?.point ?? null,
    provider: provider ? (PROVIDER_LABEL[provider] ?? provider) : null,
    fetchedAt: provider ? fetchedAt : null,
  });
  const generic = GENERIC_LOGISTICS_ADVICE[input.method];
  const advice = {
    // Tanpa data cuaca tidak boleh ada klaim tingkat bahaya (LOG-06; juga
    // constraint `logistics_advices_no_weather_means_none`).
    severity: snapshotId && ai ? ai.severity : "none",
    summary: ai?.summary ?? generic.summary,
    tips: ai?.tips ?? generic.tips,
    model: ai ? env.server.GEMINI_MODEL : null,
  };

  const { error: insertError } = await supabase.from("logistics_advices").insert({
    delivery_id: input.delivery_id,
    severity: advice.severity,
    summary: advice.summary,
    tips: advice.tips as unknown as Json,
    weather_snapshot_id: snapshotId,
    model: advice.model,
  });
  if (insertError) {
    logger.error("logistics.advice gagal disimpan", { code: insertError.code });
    return "failed";
  }

  // Saran terlihat oleh pengirim; pada `Ambil Sendiri` juga oleh penerima.
  const recipients =
    input.method === "buyer_pickup"
      ? [input.sender_id, input.receiver_id]
      : [input.sender_id];
  const link = `/transaksi/${input.transaction_id}/pengantaran`;
  await Promise.all(
    recipients.map((userId) =>
      supabase.rpc("create_notification", {
        p_user_id: userId,
        p_kind: advice.severity === "high" ? "weather_alert" : "delivery_update",
        p_title:
          advice.severity === "high"
            ? "Prakiraan hujan lebat untuk pengantaran Anda"
            : "Saran Logistik untuk pengantaran Anda sudah siap",
        p_link_path: link,
      }),
    ),
  );

  logger.info("logistics.advice dibuat", {
    deliveryId: input.delivery_id,
    withWeather: Boolean(snapshotId),
    withAi: Boolean(ai),
  });
  return "created";
}
