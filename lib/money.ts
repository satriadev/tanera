import { siteConfig } from "@/lib/config/site";

/**
 * Uang di Tanera disimpan sebagai `bigint`/`number` dalam RUPIAH UTUH.
 * Rupiah tidak punya pecahan, jadi tidak ada konversi sen dan tidak ada
 * `float` untuk uang di mana pun.
 *
 * Jangan memakai `Intl.NumberFormat` sebaris di komponen — pakai pembantu
 * di berkas ini, atau komponen `<Money />`.
 */

const rupiah = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const plain = new Intl.NumberFormat(siteConfig.locale, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** `126000` → `"Rp 126.000"` */
export function formatRupiah(amount: number): string {
  return rupiah.format(amount).replace(/ /g, " ");
}

/** `126000` → `"126.000"` — untuk tempat yang sudah menampilkan "Rp" terpisah. */
export function formatRupiahPlain(amount: number): string {
  return plain.format(amount);
}

/** `42000`, `"kg"` → `"Rp 42.000 / kg"` */
export function formatPricePerUnit(amount: number, unit: string): string {
  return `${formatRupiah(amount)} / ${unit}`;
}

/** `35000`, `48000` → `"Rp 35.000 – Rp 48.000"` */
export function formatRupiahRange(min: number, max: number): string {
  if (min === max) return formatRupiah(min);
  return `${formatRupiah(min)} – ${formatRupiah(max)}`;
}

/**
 * Pembulatan uang penyeimbang barter ke kelipatan terdekat, agar nominal
 * yang disepakati tetangga adalah angka yang wajar diucapkan.
 */
export function roundToNearest(amount: number, step: number): number {
  return Math.round(amount / step) * step;
}

/** Biaya layanan platform, dibulatkan ke rupiah utuh. */
export function serviceFee(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100);
}
