import {
  BALANCE_PAYMENT_ROUNDING_IDR,
  BARTER_BALANCED_MAX_GAP_PERCENT,
  BARTER_UNBALANCED_MIN_GAP_PERCENT,
} from "@/lib/config/constants";
import { roundToNearest } from "@/lib/money";
import type { BarterVerdict } from "@/types/domain";

/**
 * Aritmetika penilaian barter — SPEC.md §9.5.
 *
 * "Aritmetika dikerjakan kode, bukan AI." Semua angka yang ditampilkan panel
 * arbiter (nilai kedua sisi, selisih Rp dan %, putusan) dihitung di berkas
 * ini, sehingga dapat diaudit dan direproduksi. AI hanya memilih
 * rekomendasi dan menjelaskannya.
 *
 * Fungsi murni tanpa akses data: dipakai di klien (panel yang bergerak saat
 * kuantitas diubah) dan di server (nilai yang disimpan ke `barter_offers`
 * dan `agreements.terms`). Server SELALU menghitung ulang — angka dari klien
 * tidak pernah dipercaya.
 *
 * Istilah: `offered` = barang dari penawar (pembeli), `requested` = barang
 * pemilik listing (supplier) yang diminta.
 */

export type ValuedItem = {
  quantity: number;
  /** Nilai acuan per satuan dalam rupiah utuh. */
  valuePerUnit: number;
};

/** Nilai satu baris, dibulatkan ke rupiah utuh. */
export function lineValue(item: ValuedItem): number {
  return Math.round(item.quantity * item.valuePerUnit);
}

/** `nilai_sisi = Σ (kuantitas × nilai_acuan)` */
export function sideValue(items: ValuedItem[]): number {
  return items.reduce((total, item) => total + lineValue(item), 0);
}

export type BalancePayment = {
  amount: number;
  payer: "buyer" | "supplier";
};

export type BarterAssessment = {
  offeredTotal: number;
  requestedTotal: number;
  /** Selisih SETELAH uang penyeimbang diperhitungkan. */
  gapAmount: number;
  /** `|A − B| / max(A, B) × 100`, dua desimal. */
  gapPercent: number;
  verdict: BarterVerdict;
  /** Sisi yang menerima nilai lebih besar; `null` bila sama persis. */
  favored: "buyer" | "supplier" | null;
};

export function assessBarter(
  offeredTotal: number,
  requestedTotal: number,
  balance: BalancePayment | null = null,
): BarterAssessment {
  // Uang penyeimbang menambah nilai sisi pembayarnya.
  const offered = offeredTotal + (balance?.payer === "buyer" ? balance.amount : 0);
  const requested = requestedTotal + (balance?.payer === "supplier" ? balance.amount : 0);

  const gapAmount = Math.abs(offered - requested);
  const base = Math.max(offered, requested);
  const gapPercent = base === 0 ? 0 : Math.round((gapAmount / base) * 10_000) / 100;

  // Penawar memberi lebih banyak → pemilik barang menerima lebih → menguntungkan supplier.
  const favored =
    offered === requested ? null : offered > requested ? "supplier" : "buyer";

  let verdict: BarterVerdict;
  if (gapPercent <= BARTER_BALANCED_MAX_GAP_PERCENT) verdict = "balanced";
  else if (gapPercent > BARTER_UNBALANCED_MIN_GAP_PERCENT) verdict = "unbalanced";
  else verdict = favored === "supplier" ? "favors_supplier" : "favors_buyer";

  return { offeredTotal, requestedTotal, gapAmount, gapPercent, verdict, favored };
}

/**
 * Uang penyeimbang yang menutup selisih — dibulatkan ke Rp 500 terdekat
 * (`BALANCE_PAYMENT_ROUNDING_IDR`). Pembayarnya pihak yang menerima nilai
 * lebih besar. `null` bila tidak ada selisih yang perlu ditutup.
 */
export function suggestBalancePayment(
  offeredTotal: number,
  requestedTotal: number,
): BalancePayment | null {
  const gap = Math.abs(offeredTotal - requestedTotal);
  const amount = roundToNearest(gap, BALANCE_PAYMENT_ROUNDING_IDR);
  if (amount <= 0) return null;
  return { amount, payer: offeredTotal < requestedTotal ? "buyer" : "supplier" };
}

/**
 * Kuantitas barang yang diminta agar nilainya paling dekat dengan nilai yang
 * ditawarkan. Dibulatkan ke bilangan bulat untuk satuan hitung (buah, ikat,
 * butir, pot) dan ke 0,5 untuk satuan timbang (kg, liter).
 */
export function balancingQuantity(
  targetValue: number,
  valuePerUnit: number,
  unit: string,
  max: number,
): number | null {
  if (valuePerUnit <= 0) return null;
  const step = unit === "kg" || unit === "liter" ? 0.5 : unit === "gram" ? 50 : 1;
  const raw = targetValue / valuePerUnit;
  const rounded = Math.round(raw / step) * step;
  const bounded = Math.min(max, Math.max(step, rounded));
  return Number.isFinite(bounded) ? bounded : null;
}

const percentFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Selisih persen untuk ditampilkan: `52,5%`, bukan `52.45%`. */
export function formatGapPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}
