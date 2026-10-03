import Link from "next/link";
import { ScanLine, ChevronRight } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import type { DiagnosisSummary } from "../types";

/**
 * Kartu ringkasan diagnosis untuk halaman riwayat.
 * Fase 10.4.
 */

const MODE_LABELS = {
  disease: "Diagnosis Penyakit",
  harvest_quality: "Cek Kualitas Panen",
} as const;

export function DiagnosisHistoryCard({ diagnosis }: { diagnosis: DiagnosisSummary }) {
  const statusLabel = diagnosis.lowConfidence
    ? "Keyakinan rendah"
    : diagnosis.conditionName
      ? "Hasil tersedia"
      : "Selesai";

  const statusColor = diagnosis.lowConfidence ? "text-warning" : "text-success";

  return (
    <Link
      href={`/dokter-tanaman/${diagnosis.id}`}
      className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 transition-shadow hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Lihat diagnosis ${diagnosis.conditionName ?? "keyakinan rendah"} dari ${diagnosis.createdAt}`}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
        <ScanLine className="size-5 text-muted-foreground" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {diagnosis.conditionName ??
            (diagnosis.lowConfidence ? "Tidak terdiagnosis" : "Penilaian selesai")}
        </p>
        <div className="mt-0.5 flex items-center gap-2 text-caption text-muted-foreground">
          <span>{MODE_LABELS[diagnosis.mode]}</span>
          <span aria-hidden="true">·</span>
          <RelativeTime value={diagnosis.createdAt} />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className={`text-caption font-medium ${statusColor}`}>{statusLabel}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
      </div>
    </Link>
  );
}
