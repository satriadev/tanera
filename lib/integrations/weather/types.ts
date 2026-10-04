/** Satu jam prakiraan dari penyedia mana pun. `time` dalam ISO UTC. */
export type HourlyPoint = {
  time: string;
  temperatureC: number;
  humidity: number;
  /** 0–1 */
  rainProbability: number;
  /** Kode cuaca penyedia (WMO untuk Open-Meteo, kode BMKG untuk BMKG). */
  weatherCode: number;
  windKph: number;
  /** Deskripsi kondisi dari penyedia (BMKG); `null` = turunkan dari kode WMO. */
  condition: string | null;
};

export type HourlyForecast = {
  provider: "open_meteo" | "bmkg";
  hours: HourlyPoint[];
};

/**
 * Bentuk prakiraan satu titik yang disimpan di `weather_snapshots.forecast`
 * per pengantaran dan dikirim ke prompt Logistics Advisor (SPEC.md §10.4).
 */
export type ForecastPoint = {
  condition: string;
  rainProbability: number;
  temperatureC: number;
  humidity: number;
  windKph: number;
};
