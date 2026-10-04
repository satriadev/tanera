import { ShieldCheck } from "lucide-react";

import { TRUST_SCORE_WEIGHTS } from "@/lib/config/constants";
import { cn } from "@/lib/utils";

/**
 * Trust Score — SPEC.md §7.6.
 *
 * Warna angka: < 50 danger · 50–74 warning · ≥ 75 primary.
 * Tidak pernah dipetakan ke gradien atau emoji bintang.
 */

function scoreColor(score: number): string {
  if (score < 50) return "text-danger";
  if (score < 75) return "text-warning-foreground";
  return "text-primary";
}

function tierLabel(score: number, completedTransactions: number): string {
  if (completedTransactions === 0) return "Warga Baru";
  if (score >= 88 && completedTransactions >= 20) return "Pilar Komunitas";
  if (score >= 75 && completedTransactions >= 5) return "Tetangga Terpercaya";
  return "Warga";
}

export function TrustScore({ score, className }: { score: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-sm", className)}
      title={`Trust Score ${score} dari 100`}
    >
      <ShieldCheck className={cn("size-4", scoreColor(score))} aria-hidden="true" />
      <span className={cn("text-numeric", scoreColor(score))}>{score}</span>
    </span>
  );
}

export function TrustScoreCompact({
  score,
  completedTransactions,
  className,
}: {
  score: number;
  completedTransactions: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm", className)}>
      <TrustScore score={score} />
      <span className="text-muted-foreground">
        {tierLabel(score, completedTransactions)}
      </span>
    </span>
  );
}

type Components = {
  honesty: number;
  quality: number;
  education: number;
};

const COMPONENT_LABELS: Record<keyof Components, string> = {
  honesty: "Kejujuran transaksi",
  quality: "Kualitas barang",
  education: "Kontribusi forum",
};

/** Varian lengkap — hanya dipakai di halaman profil. */
export function TrustScoreDetail({
  score,
  components,
  completedTransactions,
  className,
}: {
  score: number;
  components: Components;
  completedTransactions: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-baseline gap-3">
        <span className={cn("text-numeric text-display", scoreColor(score))}>
          {score}
        </span>
        <span className="text-sm text-muted-foreground">dari 100</span>
        <span className="text-body-strong">
          {tierLabel(score, completedTransactions)}
        </span>
      </div>

      <dl className="space-y-3">
        {(Object.keys(COMPONENT_LABELS) as (keyof Components)[]).map((key) => (
          <div key={key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-sm">
                {COMPONENT_LABELS[key]}
                <span className="ml-1 text-caption text-muted-foreground">
                  {Math.round(TRUST_SCORE_WEIGHTS[key] * 100)}%
                </span>
              </dt>
              <dd className="text-numeric text-sm">{components[key]}</dd>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
              role="presentation"
            >
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(0, components[key]))}%` }}
              />
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
