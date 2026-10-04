import { History, Minus, TrendingDown, TrendingUp } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";

import type { TrustScoreEventView } from "../types";

/**
 * Riwayat perubahan Trust Score — AUTH-07. Hanya dirender untuk pemilik
 * profil; datanya juga hanya dapat dibaca pemilik (RLS).
 *
 * Arah perubahan ditandai warna + ikon + teks. Peristiwa ber-delta 0 (ulasan
 * diterima) tetap tampil: komponen kualitasnya dihitung ulang dari rata-rata
 * ulasan, bukan ditambah poin.
 */

const COMPONENT_LABEL: Record<TrustScoreEventView["component"], string> = {
  honesty: "Kejujuran",
  quality: "Kualitas barang",
  education: "Kontribusi forum",
};

export function TrustScoreHistory({ events }: { events: TrustScoreEventView[] }) {
  return (
    <section
      aria-labelledby="riwayat-skor"
      className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-6"
    >
      <div className="space-y-1">
        <h2 id="riwayat-skor" className="flex items-center gap-2 text-h3">
          <History className="size-5 text-muted-foreground" aria-hidden="true" />
          Riwayat skor Anda
        </h2>
        <p className="text-sm text-muted-foreground">
          Hanya Anda yang melihat bagian ini. Setiap perubahan skor tercatat dan tidak
          dapat diubah.
        </p>
      </div>

      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Belum ada perubahan. Skor awal Anda 60 dan bergerak setelah transaksi pertama
          selesai, ulasan diterima, atau jawaban forum Anda dipilih.
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {events.map((event) => {
            const up = event.delta > 0;
            const down = event.delta < 0;
            const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
            return (
              <li key={event.id} className="flex items-start gap-3 py-3">
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    up ? "text-success" : down ? "text-danger" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{event.reason}</p>
                  <p className="text-caption text-muted-foreground">
                    {COMPONENT_LABEL[event.component]} ·{" "}
                    <RelativeTime value={event.createdAt} className="text-caption" />
                  </p>
                </div>
                <span
                  className={cn(
                    "text-numeric shrink-0 text-sm font-semibold",
                    up ? "text-success" : down ? "text-danger" : "text-muted-foreground",
                  )}
                >
                  {up ? "+" : ""}
                  {event.delta === 0 ? "dihitung ulang" : event.delta}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
