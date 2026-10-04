import "server-only";

import { callAi } from "@/lib/ai/call";
import { buildBarterArbiterPrompt } from "@/lib/ai/prompts/barterArbiter";
import { barterArbiterSchema } from "@/lib/ai/schemas";
import { checkRateLimit } from "@/lib/ai/usage";
import {
  assessBarter,
  balancingQuantity,
  lineValue,
  sideValue,
  suggestBalancePayment,
  type BalancePayment,
  type BarterAssessment,
} from "@/lib/barter";
import { env } from "@/lib/config/env";
import { BARTER_BALANCED_MAX_GAP_PERCENT } from "@/lib/config/constants";
import { formatDate } from "@/lib/date";
import { FALLBACK_NOTICES } from "@/lib/copy";
import type { ErrorCode } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { formatRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import type { TradeListing } from "@/lib/trade/data";

import { getPriceRange } from "@/features/marketplace";

import type { BarterSelection } from "../schema";
import type { ArbiterRecommendation, ArbiterResult } from "../types";

/**
 * Fair-Trade Arbiter — SPEC.md §9.5 dan §10.3.
 *
 * Pembagian kerja yang TIDAK boleh ditukar:
 *   kode → nilai acuan, total tiap sisi, selisih Rp & %, putusan, dan
 *          daftar kandidat rekomendasi beserta angkanya
 *   AI   → memilih SATU kandidat + menjelaskannya dengan bahasa warga
 *
 * Nilai acuan barang yang diminta = harga acuan pasar kategori
 * (`get_price_range`), bukan `listings.barter_reference_value` (BR-09).
 * `submit_barter_offer()` menghitung ulang dengan sumber yang sama.
 */

export type BarterInventoryRow = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  reference_value_per_unit: number;
  category_id: string;
  category_name: string;
};

export type BarterContext = {
  listing: TradeListing;
  /** Nilai acuan per satuan barang yang diminta; null = harga acuan tidak tersedia. */
  referenceValuePerUnit: number | null;
  referenceSource: string;
  inventory: BarterInventoryRow[];
};

/** Muat listing, harga acuan, dan inventaris penawar. `null` bila listing tak terlihat. */
export async function loadBarterContext(
  userId: string,
  listingId: string,
): Promise<BarterContext | null> {
  const supabase = await createClient();
  const [listingRes, inventoryRes] = await Promise.all([
    supabase.rpc("trade_listings" as never, { p_ids: [listingId] } as never),
    supabase
      .from("inventory_items")
      .select(
        "id, name, unit, quantity, reference_value_per_unit, category_id, categories(name)",
      )
      .eq("owner_id", userId)
      .gt("quantity", 0)
      .order("name"),
  ]);
  if (listingRes.error) {
    logger.error("barter.loadContext: trade_listings gagal", {
      code: listingRes.error.code,
    });
    return null;
  }
  const listing = ((listingRes.data ?? []) as TradeListing[])[0];
  if (!listing) return null;
  if (inventoryRes.error) {
    logger.error("barter.loadContext: inventaris gagal", {
      code: inventoryRes.error.code,
    });
  }

  const price = await getPriceRange(listing.category_id);
  return {
    listing,
    referenceValuePerUnit: price?.avg ?? null,
    referenceSource: !price
      ? FALLBACK_NOTICES.arbiterUnavailable
      : price.isInternalFallback
        ? FALLBACK_NOTICES.internalReferencePrice
        : FALLBACK_NOTICES.stalePriceData(formatDate(price.observedAt)),
    inventory: (inventoryRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      unit: row.unit,
      quantity: row.quantity,
      reference_value_per_unit: row.reference_value_per_unit,
      category_id: row.category_id,
      // Relasi ke-satu diketik sebagai larik oleh klien Supabase.
      category_name:
        (Array.isArray(row.categories)
          ? row.categories[0]?.name
          : (row.categories as unknown as { name: string } | null)?.name) ?? "Lainnya",
    })),
  };
}

export type ResolvedLine = {
  inventory: BarterInventoryRow;
  quantity: number;
  value: number;
};

export type ResolvedSelection = {
  listing: TradeListing;
  requestedValuePerUnit: number;
  requestedTotal: number;
  lines: ResolvedLine[];
  offeredTotal: number;
};

/** Validasi pilihan terhadap data (BR-03, BR-04) dan hitung nilainya. */
export function resolveSelection(
  context: BarterContext,
  viewerId: string,
  selection: BarterSelection,
): { ok: true; data: ResolvedSelection } | { ok: false; code: ErrorCode } {
  const { listing } = context;
  if (listing.status !== "active") return { ok: false, code: "LISTING_NOT_ACTIVE" };
  if (listing.supplier_id === viewerId) return { ok: false, code: "LISTING_OWN_ITEM" };
  if (listing.trade_mode === "sell") return { ok: false, code: "BARTER_NOT_ALLOWED" };
  if (context.referenceValuePerUnit === null) return { ok: false, code: "UNKNOWN" };
  const free = listing.quantity_available - listing.quantity_reserved;
  if (selection.requestedQuantity > free) {
    return { ok: false, code: "LISTING_INSUFFICIENT_QUANTITY" };
  }

  const lines: ResolvedLine[] = [];
  for (const item of selection.items) {
    const inventory = context.inventory.find((i) => i.id === item.inventoryItemId);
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

  const requestedValuePerUnit = context.referenceValuePerUnit;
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

/**
 * Kandidat rekomendasi, urut dari yang paling kecil usahanya:
 * ubah kuantitas → uang penyeimbang → tambah barang (§10.3 butir 3).
 * Semua angka di sini dihitung kode; AI hanya memilih salah satunya.
 */
export function recommendationCandidates(
  resolved: ResolvedSelection,
  selection: BarterSelection,
  assessment: BarterAssessment,
): ArbiterRecommendation[] {
  if (assessment.verdict === "balanced") {
    return [{ kind: "none", reason: "Selisih nilai masih dalam batas wajar." }];
  }

  const candidates: ArbiterRecommendation[] = [];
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
    candidates.push({
      kind: "adjust_quantity",
      side: "requested",
      itemRef: listing.id,
      toQuantity: requestedTarget,
      reason: `Meminta ${requestedTarget} ${listing.unit} ${listing.title} membuat nilai kedua sisi hampir sama.`,
    });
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
      candidates.push({
        kind: "adjust_quantity",
        side: "offered",
        itemRef: only.inventory.id,
        toQuantity: offeredTarget,
        reason: `Menawarkan ${offeredTarget} ${only.inventory.unit} ${only.inventory.name} membuat nilai kedua sisi hampir sama.`,
      });
    }
  }

  // 2. Uang penyeimbang, dibulatkan ke Rp 500. Nominal besar dari penawar
  //    diletakkan setelah "tambah barang": barter bukan jual-beli terselubung.
  const balance = suggestBalancePayment(resolved.offeredTotal, resolved.requestedTotal);
  const balanceCandidate: ArbiterRecommendation | null = balance
    ? {
        kind: "balance_payment",
        amount: balance.amount,
        payer: balance.payer,
        reason: `Uang penyeimbang ${formatRupiah(balance.amount)} dari ${
          balance.payer === "buyer" ? "Anda" : "pemilik barang"
        } menutup selisih tanpa mengubah barang.`,
      }
    : null;
  const balanceFirst =
    balance !== null && (balance.amount <= 50_000 || balance.payer === "supplier");
  if (balanceCandidate && balanceFirst) candidates.push(balanceCandidate);

  // 3. Tambah barang.
  candidates.push({
    kind: "add_item",
    suggestedCategory: "Sayuran atau bumbu dapur",
    approximateValue: Math.abs(resolved.requestedTotal - resolved.offeredTotal),
    reason: "Selisihnya cukup besar. Tambahkan satu barang lagi dari inventaris Anda.",
  });
  if (balanceCandidate && !balanceFirst) candidates.push(balanceCandidate);

  return candidates;
}

/** Catatan praktis hanya bila ada — daya simpan sangat berbeda (§10.3 butir 6). */
function pairingNote(resolved: ResolvedSelection): string | null {
  const leafy = (name: string | null) => name === "Sayuran Daun";
  const requestedLeafy = leafy(resolved.listing.category_name);
  const offeredLeafy = resolved.lines.some((l) => leafy(l.inventory.category_name));
  if (requestedLeafy !== offeredLeafy) {
    return "Sayur berdaun jauh lebih cepat layu dibanding barang lainnya. Sebaiknya kedua barang diserahkan di hari yang sama.";
  }
  return null;
}

/** Penjelasan berbasis aturan — hanya untuk pengembangan tanpa kunci Gemini. */
function rulesExplanation(
  resolved: ResolvedSelection,
  selection: BarterSelection,
  assessment: BarterAssessment,
  candidates: ArbiterRecommendation[],
): NonNullable<ArbiterResult["ai"]> {
  const { listing } = resolved;
  const offeredNames = resolved.lines
    .map((l) => `${l.quantity} ${l.inventory.unit} ${l.inventory.name}`)
    .join(" dan ");
  const head = `Nilai acuan ${selection.requestedQuantity} ${listing.unit} ${listing.title} sekitar ${formatRupiah(resolved.requestedTotal)}, dan ${offeredNames} sekitar ${formatRupiah(resolved.offeredTotal)}.`;
  const tail =
    assessment.verdict === "balanced"
      ? ` Selisihnya ${assessment.gapPercent} persen, masih dalam batas wajar sehingga pertukaran ini seimbang.`
      : ` Selisihnya ${formatRupiah(assessment.gapAmount)} atau ${assessment.gapPercent} persen.`;
  return {
    explanation: head + tail,
    recommendation: candidates[0] ?? { kind: "none", reason: "Tidak ada saran." },
    pairingNote: pairingNote(resolved),
  };
}

/** Rekomendasi AI harus salah satu kandidat — angka tidak boleh diubah. */
function matchCandidate(
  picked: ArbiterRecommendation,
  candidates: ArbiterRecommendation[],
): ArbiterRecommendation | null {
  const strip = (r: ArbiterRecommendation) =>
    JSON.stringify(
      Object.entries(r)
        .filter(([key]) => key !== "reason")
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  const found = candidates.find((c) => strip(c) === strip(picked));
  return found ? { ...found, reason: picked.reason } : null;
}

/**
 * Penjelasan + rekomendasi untuk panel arbiter.
 *
 * Urutan endpoint AI (CLAUDE.md §AI): autentikasi (pemanggil) → rate limit →
 * masukan tervalidasi (pemanggil) → panggil → validasi keluaran → catat
 * `ai_usage_logs` (di `callAi`). Rate limit gagal → AI tidak dipanggil.
 * Apa pun yang gagal → `null`; angka dan putusan tetap tampil dan penawaran
 * tetap dapat dikirim (SPEC.md §9.10).
 */
export async function explainWithAi(
  userId: string,
  resolved: ResolvedSelection,
  selection: BarterSelection,
  assessment: BarterAssessment,
): Promise<ArbiterResult["ai"]> {
  const candidates = recommendationCandidates(resolved, selection, assessment);

  const [hourly, daily] = await Promise.all([
    checkRateLimit("barter-arbiter", userId, "hourly"),
    checkRateLimit("barter-arbiter", userId, "daily"),
  ]);
  if (!hourly.allowed || !daily.allowed) return null;

  if (!env.server.GEMINI_API_KEY && !env.isProduction) {
    return rulesExplanation(resolved, selection, assessment, candidates);
  }

  const result = await callAi({
    feature: "barter-arbiter",
    userId,
    prompt: buildBarterArbiterPrompt({
      requested: {
        title: resolved.listing.title,
        categoryName: resolved.listing.category_name ?? "Lainnya",
        unit: resolved.listing.unit,
        quantity: selection.requestedQuantity,
        valuePerUnit: resolved.requestedValuePerUnit,
        total: resolved.requestedTotal,
      },
      offered: resolved.lines.map((l) => ({
        name: l.inventory.name,
        categoryName: l.inventory.category_name,
        unit: l.inventory.unit,
        quantity: l.quantity,
        valuePerUnit: l.inventory.reference_value_per_unit,
        total: l.value,
      })),
      offeredTotal: resolved.offeredTotal,
      gapAmount: assessment.gapAmount,
      gapPercent: assessment.gapPercent,
      verdict: assessment.verdict,
      candidates,
    }),
    schema: barterArbiterSchema,
    timeoutMs: 10_000,
    temperature: 0.1,
  });
  if (!result.ok) return null;

  const recommendation = matchCandidate(result.data.recommendation, candidates);
  if (!recommendation) {
    logger.warn("barter.arbiter: rekomendasi AI di luar kandidat — ditolak");
    return null;
  }
  return {
    explanation: result.data.explanation,
    recommendation,
    pairingNote: result.data.pairingNote,
  };
}
