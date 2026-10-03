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
    <ol
      className={cn("flex flex-col gap-0 sm:flex-row sm:items-start sm:gap-0", className)}
    >
      {steps.map((step, index) => {
        const isFailed = failedIndex === index;
        const isDone = failedIndex === null && index < currentIndex;
        const isActive = failedIndex === null && index === currentIndex;
        const isLast = index === steps.length - 1;

        return (
          <li
            key={step.key}
            className="flex gap-3 sm:flex-1 sm:flex-col sm:gap-2"
            aria-current={isActive ? "step" : undefined}
          >
            {/* Penanda + garis penghubung */}
            <div className="flex flex-col items-center sm:w-full sm:flex-row">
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
                ) : null}
              </span>

              {!isLast ? (
                <span
                  className={cn(
                    "w-px flex-1 sm:h-px sm:w-full",
                    isDone ? "bg-primary" : "bg-border",
                  )}
                  // Garis vertikal di mobile butuh tinggi minimum agar terlihat.
                  style={{ minHeight: "1.5rem" }}
                  aria-hidden="true"
                />
              ) : null}
            </div>

            {/* Label + waktu */}
            <div className={cn("pb-6 sm:pb-0", isLast && "pb-0")}>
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
