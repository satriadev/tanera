import "server-only";

import { z } from "zod";

import { serverEnv } from "@/lib/config/env";
import { logger } from "@/lib/logger";

import type { HourlyForecast } from "./types";

/**
 * Prakiraan cuaca BMKG — `GET {BMKG_API_BASE_URL}/prakiraan-cuaca?adm4=`.
 *
 * Hanya menerima kode kelurahan/desa (adm4, mis. `31.71.03.1001`); kode
 * dicari dari titik pengantaran oleh `logistics_advice_input()`.
 * Prakiraan per 3 jam, ±3 hari. Batas penggunaan BMKG 60 permintaan/menit
 * per IP — cache 60 menit per kelurahan menjaga jauh di bawahnya. Sumber
 * wajib dicantumkan ("BMKG"), dan UI saran sudah menampilkannya.
 */

const TIMEOUT_MS = 8_000;

const slotSchema = z.object({
  utc_datetime: z.string(),
  t: z.number(),
  hu: z.number(),
  ws: z.number(),
  tp: z.number().nullable(),
  weather: z.number(),
  weather_desc: z.string(),
});

const responseSchema = z.object({
  data: z.array(z.object({ cuaca: z.array(z.array(z.unknown())) })).min(1),
});

/**
 * BMKG tidak memberi peluang hujan. Perkiraan dari kode cuaca BMKG
 * (60 hujan ringan · 61 sedang · 63 lebat · 80 hujan lokal · 95/97 petir)
 * dan curah hujan `tp` (mm), agar ambang prompt Logistics Advisor
 * (`> 0,7` = tinggi) tetap bermakna.
 */
function rainProbability(code: number, precipitationMm: number | null): number {
  const byCode =
    code === 63 || code === 95 || code === 97
      ? 0.9
      : code === 61
        ? 0.75
        : code === 60
          ? 0.6
          : code === 80
            ? 0.5
            : code === 4
              ? 0.25
              : 0.1;
  const byAmount =
    (precipitationMm ?? 0) >= 5 ? 0.8 : (precipitationMm ?? 0) > 0 ? 0.5 : 0;
  return Math.max(byCode, byAmount);
}

export async function fetchBmkg(adm4: string): Promise<HourlyForecast | null> {
  if (!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(adm4)) return null;
  const base = serverEnv.BMKG_API_BASE_URL ?? "https://api.bmkg.go.id/publik";
  const url = new URL(`${base}/prakiraan-cuaca`);
  url.searchParams.set("adm4", adm4);

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      logger.warn("weather.bmkg: respons gagal", { status: response.status });
      return null;
    }
    const parsed = responseSchema.safeParse(await response.json());
    if (!parsed.success) {
      logger.warn("weather.bmkg: respons tidak dikenal");
      return null;
    }

    const hours = parsed.data.data[0]?.cuaca.flat().flatMap((raw) => {
      const slot = slotSchema.safeParse(raw);
      if (!slot.success) return [];
      const s = slot.data;
      return [
        {
          // "2026-10-04 04:00:00" (UTC) → ISO.
          time: `${s.utc_datetime.replace(" ", "T")}Z`,
          temperatureC: s.t,
          humidity: s.hu,
          rainProbability: rainProbability(s.weather, s.tp),
          weatherCode: s.weather,
          windKph: s.ws,
          condition: s.weather_desc,
        },
      ];
    });
    return hours && hours.length > 0 ? { provider: "bmkg", hours } : null;
  } catch (error) {
    logger.warn("weather.bmkg: tidak dapat dihubungi", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}
