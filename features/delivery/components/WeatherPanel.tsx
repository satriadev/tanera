import { Cloud, CloudRain, Droplets, Sun, Thermometer, Wind } from "lucide-react";

import { FALLBACK_NOTICES } from "@/lib/copy";
import { formatSmartTimestamp } from "@/lib/date";
import { cn } from "@/lib/utils";

import type { WeatherPoint, WeatherView } from "../types";

/**
 * Cuaca lintas wilayah — LOG-04. Dua titik: asal (pengirim) dan tujuan
 * (penerima), pada jendela pengantaran.
 *
 * Yang ditampilkan hanya LABEL AREA, tidak pernah koordinat. Kuning hanya
 * untuk peluang hujan tinggi — warna ini berarti "perlu perhatian".
 */
export function WeatherPanel({
  weather,
  stageReached,
}: {
  weather: WeatherView | null;
  /** Prakiraan baru diambil saat tahap Diproses. */
  stageReached: boolean;
}) {
  if (!weather) {
    return (
      <p className="flex items-start gap-2 rounded-md bg-surface-muted p-3 text-sm text-muted-foreground">
        <Cloud className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {stageReached
          ? FALLBACK_NOTICES.noWeatherData
          : "Prakiraan cuaca diambil saat pesanan mulai diproses."}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <PointCard title="Titik asal" point={weather.origin} />
        <PointCard title="Titik tujuan" point={weather.destination} />
      </div>
      <p className="text-caption text-muted-foreground">
        Prakiraan {weather.provider}, diambil {formatSmartTimestamp(weather.fetchedAt)}.
        Lokasi ditampilkan sebagai area perkiraan.
      </p>
    </div>
  );
}

function PointCard({ title, point }: { title: string; point: WeatherPoint | null }) {
  if (!point) {
    return (
      <div className="rounded-md border border-border p-3 text-sm text-muted-foreground">
        <p className="text-label uppercase">{title}</p>
        <p className="mt-1">Tidak ada data</p>
      </div>
    );
  }

  const rainy = point.rainProbability >= 0.5;
  const Icon = rainy ? CloudRain : point.rainProbability >= 0.25 ? Cloud : Sun;

  return (
    <div
      className={cn(
        "rounded-md border p-3",
        rainy ? "border-warning/30 bg-warning-soft" : "border-border",
      )}
    >
      <p className="text-label uppercase text-muted-foreground">
        {title}
        {point.areaLabel ? ` · ${point.areaLabel}` : null}
      </p>
      <p className="mt-1 flex items-center gap-2 text-body-strong">
        <Icon
          className={cn("size-5", rainy ? "text-warning" : "text-muted-foreground")}
          aria-hidden="true"
        />
        {point.condition}
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        <div className="flex items-center gap-1" title="Peluang hujan">
          <dt>
            <CloudRain className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Peluang hujan</span>
          </dt>
          <dd className="text-numeric">{Math.round(point.rainProbability * 100)}%</dd>
        </div>
        <div className="flex items-center gap-1" title="Suhu">
          <dt>
            <Thermometer className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Suhu</span>
          </dt>
          <dd className="text-numeric">{Math.round(point.temperatureC)}°C</dd>
        </div>
        <div className="flex items-center gap-1" title="Kelembapan dan angin">
          <dt>
            <Droplets className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Kelembapan</span>
          </dt>
          <dd className="text-numeric">{Math.round(point.humidity)}%</dd>
        </div>
      </dl>
      <p className="mt-1 flex items-center gap-1 text-caption text-muted-foreground">
        <Wind className="size-4" aria-hidden="true" />
        Angin {Math.round(point.windKph)} km/jam
      </p>
    </div>
  );
}
