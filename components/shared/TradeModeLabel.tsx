import { Banknote, Repeat } from "lucide-react";

import { cn } from "@/lib/utils";
import type { TradeMode } from "@/types/domain";

/**
 * Label tipe transaksi. Tidak ada yang boleh merender label ini sendiri.
 *
 * Selalu **ikon dan teks** — status tidak boleh dibedakan hanya oleh warna
 * (SPEC.md §7.3).
 */

const BASE =
  "w-max inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-caption";

const SELL = "border-brand-200 bg-surface-brand text-surface-brand-foreground";
const BARTER = "border-clay-200 bg-barter-soft text-barter-strong";

function SellLabel({ className }: { className?: string }) {
  return (
    <span className={cn(BASE, SELL, className)}>
      <Banknote className="size-4" aria-hidden="true" />
      Dijual
    </span>
  );
}

function BarterLabel({ className }: { className?: string }) {
  return (
    <span className={cn(BASE, BARTER, className)}>
      <Repeat className="size-4" aria-hidden="true" />
      Barter
    </span>
  );
}

export function TradeModeLabel({
  mode,
  className,
}: {
  mode: TradeMode;
  className?: string;
}) {
  if (mode === "sell") return <SellLabel className={className} />;
  if (mode === "barter") return <BarterLabel className={className} />;

  // `both`: dua label berdampingan, bukan satu label gabungan — pembeli perlu
  // melihat kedua jalur tersedia.
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      <SellLabel />
      <BarterLabel />
    </span>
  );
}

export function tradeModeText(mode: TradeMode): string {
  if (mode === "sell") return "Hanya Dijual";
  if (mode === "barter") return "Hanya Barter";
  return "Bisa Keduanya";
}
