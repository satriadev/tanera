import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX, Hourglass } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

import type { NextStep } from "../types";

/**
 * "Menunggu apa, dari siapa" — kalimat pertama di halaman transaksi
 * (SPEC.md §4.9).
 *
 * Bila giliran ada pada pengguna, tombolnya adalah SATU-SATUNYA tombol
 * `primary` di halaman. Bila menunggu pihak lain, tombolnya sekunder.
 * Nada mengikuti makna warna: kuning = perlu tindakan Anda, netral =
 * menunggu, hijau = selesai, merah = dibatalkan.
 */

const TONE = {
  action: {
    box: "border-warning/30 bg-warning-soft",
    icon: CircleAlert,
    color: "text-warning",
    label: "Giliran Anda",
  },
  waiting: {
    box: "border-border bg-surface-muted",
    icon: Hourglass,
    color: "text-muted-foreground",
    label: "Menunggu",
  },
  done: {
    box: "border-success/25 bg-success-soft",
    icon: CircleCheck,
    color: "text-success",
    label: "Selesai",
  },
  cancelled: {
    box: "border-danger/25 bg-danger-soft",
    icon: CircleX,
    color: "text-danger",
    label: "Dibatalkan",
  },
} as const;

export function NextStepBanner({
  step,
  compact = false,
  className,
}: {
  step: NextStep;
  /**
   * Bentuk ringkas untuk panel samping obrolan. Aksi `Buka Obrolan`
   * disembunyikan — pengguna sudah berada di ruang obrolannya.
   */
  compact?: boolean;
  className?: string;
}) {
  const tone = TONE[step.tone];
  const Icon = tone.icon;
  const action = compact && step.action?.href.startsWith("/obrolan") ? null : step.action;

  return (
    <section
      aria-label="Langkah berikutnya"
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4",
        !compact && "sm:flex-row sm:items-center sm:justify-between sm:p-5",
        tone.box,
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon className={cn("mt-0.5 size-5 shrink-0", tone.color)} aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-label uppercase text-muted-foreground">{tone.label}</p>
          <p className={compact ? "text-sm" : "text-body-strong"}>{step.text}</p>
        </div>
      </div>

      {action ? (
        <Button
          asChild
          variant={step.actor === "viewer" ? "primary" : "secondary"}
          size={compact ? "sm" : "default"}
          className={cn("shrink-0", compact && "w-full")}
        >
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </section>
  );
}
