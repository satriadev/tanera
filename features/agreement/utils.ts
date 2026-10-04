import { DELIVERY_METHOD_LABELS } from "@/lib/copy";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";

import type { ParsedTerms } from "./types";

/**
 * Pembantu murni fitur kesepakatan — aman untuk server dan klien.
 */

/** Selisih zona waktu aplikasi (Asia/Jakarta, WIB) terhadap UTC. */
const APP_UTC_OFFSET = "+07:00";
const APP_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Tanggal + jam dari formulir (dibaca sebagai WIB) → ISO UTC.
 *
 * Offset ditulis eksplisit: server berjalan di UTC, jadi `new Date("…T08:00")`
 * tanpa offset akan bergeser tujuh jam dari maksud pengguna.
 */
export function toScheduledIso(date: string, time: string): string | null {
  const at = new Date(`${date}T${time}:00${APP_UTC_OFFSET}`);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

/** ISO UTC → `{ date: "2026-10-04", time: "08:00" }` dalam WIB, untuk isian bawaan. */
export function fromScheduledIso(iso: string | null): { date: string; time: string } {
  const base = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const wib = new Date(base.getTime() + APP_UTC_OFFSET_MS).toISOString();
  return { date: wib.slice(0, 10), time: iso ? wib.slice(11, 16) : "08:00" };
}

/** Nomor dokumen yang dapat diucapkan: `KSP-1A2B3C4D-V2`. */
export function documentNumber(transactionId: string, version: number): string {
  return `KSP-${transactionId.replace(/-/g, "").slice(-8).toUpperCase()}-V${version}`;
}

/**
 * Perubahan antar-versi dalam kalimat pendek — dipakai riwayat versi agar
 * pengguna tahu persis apa yang berubah sebelum menekan ACC lagi.
 */
export function describeChanges(
  previous: {
    terms: ParsedTerms;
    deliveryMethod: string;
    scheduledAt: string | null;
    note: string | null;
  },
  next: {
    terms: ParsedTerms;
    deliveryMethod: string;
    scheduledAt: string | null;
    note: string | null;
  },
): string[] {
  const changes: string[] = [];
  const a = previous.terms;
  const b = next.terms;

  if (a.kind === "sale" && b.kind === "sale") {
    if (a.quantity !== b.quantity) {
      changes.push(`Jumlah ${a.quantity} → ${b.quantity} ${b.unit}`);
    }
    if (a.unitPrice !== b.unitPrice) {
      changes.push(
        `Harga ${formatRupiah(a.unitPrice)} → ${formatRupiah(b.unitPrice)} per ${b.unit}`,
      );
    }
    if (a.totalAmount !== b.totalAmount) {
      changes.push(
        `Total ${formatRupiah(a.totalAmount)} → ${formatRupiah(b.totalAmount)}`,
      );
    }
  }

  if (a.kind === "barter" && b.kind === "barter") {
    const sides = [
      ["supplierSide", "pemilik barang"],
      ["buyerSide", "penawar"],
    ] as const;
    for (const [side, label] of sides) {
      for (const item of b[side]) {
        const before = a[side].find((x) => x.name === item.name);
        if (!before)
          changes.push(
            `Barang ${label} ditambah: ${item.name} ${item.quantity} ${item.unit}`,
          );
        else if (before.quantity !== item.quantity) {
          changes.push(`${item.name} ${before.quantity} → ${item.quantity} ${item.unit}`);
        }
      }
      for (const item of a[side]) {
        if (!b[side].some((x) => x.name === item.name)) {
          changes.push(`Barang ${label} dihapus: ${item.name}`);
        }
      }
    }
    const balanceA = a.balancePayment?.amount ?? 0;
    const balanceB = b.balancePayment?.amount ?? 0;
    if (balanceA !== balanceB || a.balancePayment?.payer !== b.balancePayment?.payer) {
      changes.push(
        balanceB === 0
          ? "Uang penyeimbang dihapus"
          : `Uang penyeimbang ${formatRupiah(balanceB)} dibayar ${b.balancePayment?.payerName ?? ""}`.trim(),
      );
    }
  }

  if (previous.deliveryMethod !== next.deliveryMethod) {
    changes.push(
      `Pengantaran: ${DELIVERY_METHOD_LABELS[next.deliveryMethod as keyof typeof DELIVERY_METHOD_LABELS] ?? next.deliveryMethod}`,
    );
  }
  if (previous.scheduledAt !== next.scheduledAt && next.scheduledAt) {
    changes.push(`Jadwal ${formatDateTime(next.scheduledAt)}`);
  }
  if ((previous.note ?? "") !== (next.note ?? "")) changes.push("Catatan diubah");

  return changes;
}
