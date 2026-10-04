import { Sparkle } from "lucide-react";

import { AI_DISCLAIMERS, AI_LABELS } from "@/lib/copy";
import { cn } from "@/lib/utils";

/**
 * Satu-satunya cara menandai keluaran AI di UI.
 *
 * Wajib dipakai pada: komentar Jawaban AI di forum, hasil Plant Doctor,
 * putusan Fair-Trade Arbiter, dan Saran Logistik.
 *
 * Ikon `sparkle` HANYA boleh muncul di dalam komponen ini — agar "AI" tidak
 * menjadi hiasan di tempat lain. Warna penanda selalu `info`, tidak pernah
 * ungu, tidak pernah gradien. SPEC.md §7.6.
 */

export type AiFeature = keyof typeof AI_LABELS;

type AiNoticeProps = {
  feature: AiFeature;
  children: React.ReactNode;
  /**
   * Sumber dan waktu data eksternal yang mendasari keluaran, mis.
   * "Berdasarkan prakiraan BMKG, diambil 14:05 hari ini."
   * Wajib diisi bila keluaran bergantung data luar.
   */
  source?: string;
  /** Mengganti penafian bawaan fitur ini. Jangan dihilangkan. */
  disclaimer?: string;
  className?: string;
};

export function AiNotice({
  feature,
  children,
  source,
  disclaimer,
  className,
}: AiNoticeProps) {
  return (
    <section
      className={cn("rounded-lg border border-info/20 bg-info-soft p-4", className)}
    >
      <h3 className="flex items-center gap-2 text-h3">
        <Sparkle className="size-4 text-info" aria-hidden="true" />
        {AI_LABELS[feature]}
      </h3>

      <div className="mt-3 space-y-3 text-body">{children}</div>

      {source ? (
        <p className="mt-3 text-caption text-muted-foreground">{source}</p>
      ) : null}

      <p className="mt-3 border-t border-info/20 pt-3 text-sm text-muted-foreground">
        {disclaimer ?? AI_DISCLAIMERS[feature]}
      </p>
    </section>
  );
}
