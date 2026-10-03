import "server-only";

import {
  assessBarter,
  balancingQuantity,
  lineValue,
  sideValue,
  suggestBalancePayment,
  type BalancePayment,
  type BarterAssessment,
} from "@/lib/barter";
import { BARTER_BALANCED_MAX_GAP_PERCENT } from "@/lib/config/constants";
import { BARTER_VERDICT_LABELS } from "@/lib/copy";
import type { ErrorCode } from "@/lib/errors";
import type { MockDb, MockListing } from "@/lib/mock/db";
import { formatRupiah } from "@/lib/money";
import type { Tables } from "@/types/database";

import type { BarterSelection } from "../schema";
import type { ArbiterRecommendation, ArbiterResult } from "../types";

/**
 * Fair-Trade Arbiter — SPEC.md §9.5 dan §10.3.
 *
 * Pembagian kerja yang TIDAK boleh ditukar:
 *   kode → nilai acuan, total tiap sisi, selisih Rp & %, putusan
 *   AI   → memilih SATU rekomendasi + menjelaskannya dengan bahasa warga
 *
 * `mockArbiterAi` di bawah meniru keluaran `barterArbiterSchema` secara
 * deterministik. BE: ganti dengan
 *   callAi({ feature: "barter_arbiter", schema: barterArbiterSchema,
 *            prompt: barterArbiterPrompt({...angka dari kode...}),
 *            timeoutMs: 10_000, temperature: 0.1 })
 * didahului rate limit 60/jam. Gagal → `ai: null`; panel tetap menampilkan
 * angka dan putusan, dan penawaran TETAP dapat dikirim (SPEC.md §9.10).
 */

export type ResolvedLine = {
  inventory: Tables<"inventory_items">;
  quantity: number;
  value: number;
};

export type ResolvedSelection = {
  listing: MockListing;
  requestedValuePerUnit: number;
  requestedTotal: number;
  lines: ResolvedLine[];
  offeredTotal: number;
};

/** Validasi pilihan terhadap data (BR-03, BR-04) dan hitung nilainya. */
export function resolveSelection(
  db: MockDb,
  viewerId: string,
  selection: BarterSelection,
): { ok: true; data: ResolvedSelection } | { ok: false; code: ErrorCode } {
  const listing = db.listings.find((l) => l.id === selection.listingId);
  if (!listing || listing.status !== "active")
    return { ok: false, code: "LISTING_NOT_ACTIVE" };
  if (listing.supplier_id === viewerId) return { ok: false, code: "LISTING_OWN_ITEM" };
  if (listing.trade_mode === "sell") return { ok: false, code: "BARTER_NOT_ALLOWED" };
  const free = listing.quantity_available - listing.quantity_reserved;
  if (selection.requestedQuantity > free) {
    return { ok: false, code: "LISTING_INSUFFICIENT_QUANTITY" };
  }

  const lines: ResolvedLine[] = [];
  for (const item of selection.items) {
    const inventory = db.inventory_items.find(
      (i) => i.id === item.inventoryItemId && i.owner_id === viewerId,
    );
    if (!inventory) return { ok: false, code: "BARTER_EMPTY_OFFER" };
    if (item.quantity > inventory.quantity)
      return { ok: false, code: "INVENTORY_INSUFFICIENT" };
    lines.push({
      inventory,
      quantity: item.quantity,
      value: lineValue({
        quantity: item.quantity,
        valuePerUnit: inventory.reference_value_per_unit,
      }),
    });
  }

  const requestedValuePerUnit =
    listing.barter_reference_value ?? listing.price_per_unit ?? 0;
  return {
    ok: true,
    data: {
      listing,
      requestedValuePerUnit,
      requestedTotal: lineValue({
        quantity: selection.requestedQuantity,
        valuePerUnit: requestedValuePerUnit,
      }),
      lines,
      offeredTotal: sideValue(
        lines.map((l) => ({
          quantity: l.quantity,
          valuePerUnit: l.inventory.reference_value_per_unit,
        })),
      ),
    },
  };
}

export function assess(
  resolved: ResolvedSelection,
  balance: BalancePayment | null,
): BarterAssessment {
  return assessBarter(resolved.offeredTotal, resolved.requestedTotal, balance);
}

/** Tiruan keluaran AI — patuh batasan prompt §10.3. */
export function mockArbiterAi(
  db: MockDb,
  resolved: ResolvedSelection,
  selection: BarterSelection,
  assessment: BarterAssessment,
): NonNullable<ArbiterResult["ai"]> {
  const { listing } = resolved;
  const verdictText = BARTER_VERDICT_LABELS[assessment.verdict].toLowerCase();
  const offeredNames = resolved.lines
    .map((l) => `${l.quantity} ${l.inventory.unit} ${l.inventory.name}`)
    .join(" dan ");

  const explanation =
    assessment.verdict === "balanced"
      ? `Nilai acuan ${selection.requestedQuantity} ${listing.unit} ${listing.title} sekitar ${formatRupiah(resolved.requestedTotal)}, dan ${offeredNames} sekitar ${formatRupiah(resolved.offeredTotal)}. Selisihnya ${assessment.gapPercent} persen, masih dalam batas wajar sehingga pertukaran ini seimbang.`
      : `Nilai acuan ${selection.requestedQuantity} ${listing.unit} ${listing.title} sekitar ${formatRupiah(resolved.requestedTotal)}, sedangkan ${offeredNames} sekitar ${formatRupiah(resolved.offeredTotal)}. Selisihnya ${formatRupiah(assessment.gapAmount)} atau ${assessment.gapPercent} persen, sehingga pertukaran ini ${verdictText}.`;

  return {
    explanation,
    recommendation: recommend(resolved, selection, assessment),
    pairingNote: pairingNote(db, resolved),
  };
}

/**
 * Satu rekomendasi, yang paling kecil usahanya:
 * ubah kuantitas → uang penyeimbang → tambah barang (§10.3 butir 3).
 */
function recommend(
  resolved: ResolvedSelection,
  selection: BarterSelection,
  assessment: BarterAssessment,
): ArbiterRecommendation {
  if (assessment.verdict === "balanced") {
    return { kind: "none", reason: "Selisih nilai masih dalam batas wajar." };
  }

  const { listing } = resolved;
  const free = listing.quantity_available - listing.quantity_reserved;
  const withinBalance = (offered: number, requested: number) =>
    assessBarter(offered, requested).gapPercent <= BARTER_BALANCED_MAX_GAP_PERCENT;

  // 1a. Ubah kuantitas barang yang diminta.
  const requestedTarget = balancingQuantity(
    resolved.offeredTotal,
    resolved.requestedValuePerUnit,
    listing.unit,
    free,
  );
  if (
    requestedTarget !== null &&
    requestedTarget !== selection.requestedQuantity &&
    withinBalance(
      resolved.offeredTotal,
      lineValue({
        quantity: requestedTarget,
        valuePerUnit: resolved.requestedValuePerUnit,
      }),
    )
  ) {
    return {
      kind: "adjust_quantity",
      side: "requested",
      itemRef: listing.id,
      toQuantity: requestedTarget,
      reason: `Meminta ${requestedTarget} ${listing.unit} ${listing.title} membuat nilai kedua sisi hampir sama.`,
    };
  }

  // 1b. Ubah kuantitas satu-satunya barang yang ditawarkan.
  const only = resolved.lines.length === 1 ? resolved.lines[0] : undefined;
  if (only) {
    const offeredTarget = balancingQuantity(
      resolved.requestedTotal,
      only.inventory.reference_value_per_unit,
      only.inventory.unit,
      only.inventory.quantity,
    );
    if (
      offeredTarget !== null &&
      offeredTarget !== only.quantity &&
      withinBalance(
        lineValue({
          quantity: offeredTarget,
          valuePerUnit: only.inventory.reference_value_per_unit,
        }),
        resolved.requestedTotal,
      )
    ) {
      return {
        kind: "adjust_quantity",
        side: "offered",
        itemRef: only.inventory.id,
        toQuantity: offeredTarget,
        reason: `Menawarkan ${offeredTarget} ${only.inventory.unit} ${only.inventory.name} membuat nilai kedua sisi hampir sama.`,
      };
    }
  }

  // 2. Uang penyeimbang, dibulatkan ke Rp 500.
  const balance = suggestBalancePayment(resolved.offeredTotal, resolved.requestedTotal);
  if (balance && (balance.amount <= 50_000 || balance.payer === "supplier")) {
    return {
      kind: "balance_payment",
      amount: balance.amount,
      payer: balance.payer,
      reason: `Uang penyeimbang ${formatRupiah(balance.amount)} dari ${
        balance.payer === "buyer" ? "Anda" : "pemilik barang"
      } menutup selisih tanpa mengubah barang.`,
    };
  }

  // 3. Tambah barang.
  return {
    kind: "add_item",
    suggestedCategory: "Sayuran atau bumbu dapur",
    approximateValue: Math.abs(resolved.requestedTotal - resolved.offeredTotal),
    reason: "Selisihnya cukup besar. Tambahkan satu barang lagi dari inventaris Anda.",
  };
}

/** Catatan praktis hanya bila ada — daya simpan sangat berbeda (§10.3 butir 6). */
function pairingNote(db: MockDb, resolved: ResolvedSelection): string | null {
  const categoryOf = (id: string) => db.categories.find((c) => c.id === id)?.name ?? "";
  const leafy = (name: string) => name === "Sayuran Daun";
  const requestedLeafy = leafy(categoryOf(resolved.listing.category_id));
  const offeredLeafy = resolved.lines.some((l) =>
    leafy(categoryOf(l.inventory.category_id)),
  );
  if (requestedLeafy !== offeredLeafy) {
    return "Sayur berdaun jauh lebih cepat layu dibanding barang lainnya. Sebaiknya kedua barang diserahkan di hari yang sama.";
  }
  return null;
}
