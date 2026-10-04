import "server-only";

import { z } from "zod";

import { serverEnv } from "@/lib/config/env";
import type { Point } from "@/lib/geo";
import { logger } from "@/lib/logger";

import type { HourlyForecast } from "./types";

/**
 * Open-Meteo Forecast API — gratis, tanpa kunci, menerima koordinat.
 * Rujukan: open-meteo.com/en/docs (parameter `hourly`, satuan bawaan
 * °C, %, km/h).
 */

const TIMEOUT_MS = 8_000;

const responseSchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()),
    relative_humidity_2m: z.array(z.number().nullable()),
    precipitation_probability: z.array(z.number().nullable()),
    weather_code: z.array(z.number().nullable()),
    wind_speed_10m: z.array(z.number().nullable()),
  }),
});

export async function fetchOpenMeteo(point: Point): Promise<HourlyForecast | null> {
  const url = new URL(`${serverEnv.OPEN_METEO_BASE_URL}/forecast`);
  url.searchParams.set("latitude", point.lat.toFixed(4));
  url.searchParams.set("longitude", point.lng.toFixed(4));
  url.searchParams.set(
    "hourly",
    "temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m",
  );
  // Waktu dalam UTC agar dapat dibandingkan langsung dengan `timestamptz`.
  url.searchParams.set("timezone", "GMT");
  url.searchParams.set("forecast_days", "3");

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      logger.warn("weather.openMeteo: respons gagal", { status: response.status });
      return null;
    }
    const parsed = responseSchema.safeParse(await response.json());
    if (!parsed.success) {
      logger.warn("weather.openMeteo: respons tidak dikenal");
      return null;
    }
    const h = parsed.data.hourly;
    const hours = h.time.flatMap((time, i) => {
      const temperatureC = h.temperature_2m[i];
      const humidity = h.relative_humidity_2m[i];
      const rain = h.precipitation_probability[i];
      const weatherCode = h.weather_code[i];
      const windKph = h.wind_speed_10m[i];
      if (
        temperatureC == null ||
        humidity == null ||
        rain == null ||
        weatherCode == null ||
        windKph == null
      ) {
        return [];
      }
      return [
        {
          time: `${time}:00Z`,
          temperatureC,
          humidity,
          rainProbability: rain / 100,
          weatherCode,
          windKph,
          condition: null,
        },
      ];
    });
    return hours.length > 0 ? { provider: "open_meteo", hours } : null;
  } catch (error) {
    logger.warn("weather.openMeteo: tidak dapat dihubungi", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}
