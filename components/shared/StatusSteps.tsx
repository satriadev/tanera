import { Check, X } from "lucide-react";

import { formatSmartTimestamp } from "@/lib/date";
import { cn } from "@/lib/utils";

/**
 * Tracking bar pengantaran — SPEC.md §7.6.
 *
 * Horizontal ≥ 640 px, vertikal di bawahnya. Tanpa animasi berdenyut, tanpa
 * gradien, tanpa persentase palsu.
 */

export type Step = {
  key: string;
  label: string;
  /** Waktu tahap ini tercapai; null bila belum. */
  reachedAt?: string | Date | null;
};

type StatusStepsProps = {
  steps: Step[];
  /** Indeks tahap yang sedang aktif. */
  currentIndex: number;
  /** Bila diisi, jalur berhenti di indeks ini dan ditandai gagal. */
  failedIndex?: number | null;
  failedLabel?: string;
  className?: string;
};

export function StatusSteps({
  steps,
  currentIndex,
  failedIndex = null,
  failedLabel = "Transaksi berhenti di tahap ini",
  className,
}: StatusStepsProps) {
  return (
    <ol className={cn("flex flex-col sm:flex-row", className)}>
      {steps.map((step, index) => {
        const isFailed = failedIndex === index;
        const isDone = failedIndex === null && index < currentIndex;
        const isActive = failedIndex === null && index === currentIndex;
        const isFirst = index === 0;
        const isLast = index === steps.length - 1;
        // Garis menuju tahap ini terisi bila tahap ini sudah tercapai;
        // garis keluar terisi bila tahap berikutnya sudah tercapai.
        const inboundReached =
          failedIndex === null ? index <= currentIndex : index <= failedIndex;
        const outboundReached = failedIndex === null && index < currentIndex;

        return (
          <li
            key={step.key}
            className="flex min-w-0 gap-3 sm:flex-1 sm:flex-col sm:gap-2"
            aria-current={isActive ? "step" : undefined}
          >
            {/*
              Penanda + garis. Di mobile: penanda lalu garis vertikal ke bawah.
              Di ≥ 640 px: separuh garis kiri · penanda · separuh garis kanan,
              sehingga penanda dan labelnya tepat di tengah kolom.
            */}
            <div className="flex flex-col items-center sm:flex-row">
              <span
                className={cn(
                  "hidden h-0.5 flex-1 sm:block",
                  isFirst && "invisible",
                  inboundReached ? "bg-primary" : "bg-border",
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border",
                  isFailed && "border-danger bg-surface text-danger",
                  isDone && "border-primary bg-primary text-primary-foreground",
                  isActive && "border-2 border-primary bg-surface",
                  !isFailed && !isDone && !isActive && "border-border-strong bg-surface",
                )}
              >
                {isFailed ? (
                  <X className="size-3.5" aria-hidden="true" />
                ) : isDone ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : isActive ? (
                  <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                ) : null}
              </span>
              <span
                className={cn(
                  "w-0.5 flex-1 sm:h-0.5 sm:w-auto",
                  isLast && "hidden sm:invisible sm:block",
                  outboundReached ? "bg-primary" : "bg-border",
                )}
                aria-hidden="true"
              />
            </div>

            {/* Label + waktu */}
            <div
              className={cn(
                "min-w-0 pb-6 sm:px-1 sm:pb-0 sm:text-center",
                isLast && "pb-0",
              )}
            >
              <p
                className={cn(
                  "text-sm",
                  isActive && "font-semibold text-foreground",
                  isDone && "text-foreground",
                  isFailed && "font-semibold text-danger",
                  !isDone && !isActive && !isFailed && "text-muted-foreground",
                )}
              >
                {step.label}
              </p>
              {step.reachedAt ? (
                <p className="text-caption text-muted-foreground">
                  {formatSmartTimestamp(step.reachedAt)}
                </p>
              ) : null}
              {isFailed ? (
                <p className="text-caption text-danger">{failedLabel}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
