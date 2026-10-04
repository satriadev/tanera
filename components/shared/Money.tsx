import { cn } from "@/lib/utils";
import { formatPricePerUnit, formatRupiah, formatRupiahRange } from "@/lib/money";

/**
 * Satu-satunya cara merender rupiah di UI.
 *
 * Memakai `.text-numeric` (tabular-nums) agar kolom angka sejajar antar-baris
 * — SPEC.md §7.4.
 */

type MoneyProps = {
  /** Nilai dalam rupiah utuh. */
  amount: number;
  /** Bila diisi, dirender sebagai "Rp 42.000 / kg". */
  unit?: string;
  className?: string;
};

export function Money({ amount, unit, className }: MoneyProps) {
  return (
    <span className={cn("text-numeric", className)}>
      {unit ? formatPricePerUnit(amount, unit) : formatRupiah(amount)}
    </span>
  );
}

type MoneyRangeProps = {
  min: number;
  max: number;
  className?: string;
};

export function MoneyRange({ min, max, className }: MoneyRangeProps) {
  return (
    <span className={cn("text-numeric", className)}>{formatRupiahRange(min, max)}</span>
  );
}
