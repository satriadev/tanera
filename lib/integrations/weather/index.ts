import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { serverEnv } from "@/lib/config/env";
import { gridCellKey, type Point } from "@/lib/geo";
import { logger } from "@/lib/logger";
import type { Database, Json } from "@/types/database";

import { fetchBmkg } from "./bmkg";
import { fetchOpenMeteo } from "./openMeteo";
import type { ForecastPoint, HourlyForecast } from "./types";

export type { ForecastPoint, HourlyForecast } from "./types";

/**
 * Prakiraan cuaca per titik — LOG-04, LOG-07, SPEC.md §9.10.
 *
 * Urutan penyedia mengikuti `WEATHER_PRIMARY_PROVIDER` (bawaan BMKG, lalu
 * Open-Meteo). BMKG butuh kode kelurahan (adm4); tanpa kode itu langsung ke
 * Open-Meteo. Keduanya gagal → `null`, pemanggil tetap berjalan tanpa cuaca.
 *
 * Cache: satu baris `weather_snapshots` tanpa `delivery_id`, berlaku 60
 * menit, dibagi semua pengantaran di area yang sama — kuncinya
 * `bmkg:<adm4>` untuk BMKG dan sel grid untuk Open-Meteo. Klien Supabase
 * dioper pemanggil: penulisan cache butuh service role (`app/api/cron/*`).
 */

const CACHE_TTL_MS = 60 * 60_000;

const hourlySchema = z.object({
  provider: z.enum(["open_meteo", "bmkg"]),
  hours: z
    .array(
      z.object({
        time: z.string(),
        temperatureC: z.number(),
        humidity: z.number(),
        rainProbability: z.number(),
        weatherCode: z.number(),
        windKph: z.number(),
        condition: z.string().nullable().default(null),
      }),
    )
    .min(1),
});

async function cached(
  supabase: SupabaseClient<Database>,
  key: string,
  fetcher: () => Promise<HourlyForecast | null>,
): Promise<HourlyForecast | null> {
  const { data } = await supabase
    .from("weather_snapshots")
    .select("forecast")
    .eq("grid_cell", key)
    .is("delivery_id", null)
    .gt("fetched_at", new Date(Date.now() - CACHE_TTL_MS).toISOString())
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const hit = hourlySchema.safeParse(data?.forecast);
  if (hit.success) return hit.data;

  const fresh = await fetcher();
  if (!fresh) return null;

  const first = fresh.hours[0];
  const last = fresh.hours.at(-1);
  if (first && last && last.time > first.time) {
    const { error } = await supabase.from("weather_snapshots").insert({
      grid_cell: key,
      provider: fresh.provider,
      forecast: fresh as unknown as Json,
      valid_from: first.time,
      valid_to: last.time,
    });
    // Cache gagal disimpan tidak menggagalkan prakiraan.
    if (error) logger.warn("weather: cache gagal disimpan", { code: error.code });
  }
  return fresh;
}

export async function getHourlyForecast(
  supabase: SupabaseClient<Database>,
  location: { point: Point; adm4: string | null },
): Promise<HourlyForecast | null> {
  const { adm4, point } = location;
  const bmkg = () =>
    adm4
      ? cached(supabase, `bmkg:${adm4}`, () => fetchBmkg(adm4))
      : Promise.resolve(null);
  const openMeteo = () =>
    cached(supabase, gridCellKey(point), () => fetchOpenMeteo(point));

  const [primary, fallback] =
    serverEnv.WEATHER_PRIMARY_PROVIDER === "bmkg" ? [bmkg, openMeteo] : [openMeteo, bmkg];
  return (await primary()) ?? (await fallback());
}

/** Kode cuaca WMO (Open-Meteo) → kondisi dalam Bahasa Indonesia. */
function wmoCondition(code: number): string {
  if (code === 0) return "Cerah";
  if (code <= 2) return "Cerah berawan";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Berkabut";
  if (code >= 51 && code <= 57) return "Gerimis";
  if (code === 61 || code === 80) return "Hujan ringan";
  if (code === 63 || code === 66 || code === 81) return "Hujan sedang";
  if (code === 65 || code === 67 || code === 82) return "Hujan lebat";
  if (code >= 95) return "Badai petir";
  return "Berawan";
}

/** Slot prakiraan yang paling dekat dengan `at`. `null` bila di luar jangkauan. */
export function forecastAt(forecast: HourlyForecast, at: Date): ForecastPoint | null {
  const target = at.getTime();
  let best: (typeof forecast.hours)[number] | null = null;
  let bestGap = Infinity;
  for (const hour of forecast.hours) {
    const gap = Math.abs(new Date(hour.time).getTime() - target);
    if (gap < bestGap) {
      best = hour;
      bestGap = gap;
    }
  }
  // Lebih dari 3 jam dari slot terdekat → prakiraan tidak relevan.
  if (!best || bestGap > 3 * 3_600_000) return null;
  return {
    condition: best.condition ?? wmoCondition(best.weatherCode),
    rainProbability: best.rainProbability,
    temperatureC: best.temperatureC,
    humidity: best.humidity,
    windKph: best.windKph,
  };
}
