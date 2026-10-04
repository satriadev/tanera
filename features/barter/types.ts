import type { BarterAssessment } from "@/lib/barter";
import type { TradeMode, UserSummary } from "@/types/domain";

export type BarterInventoryOption = {
  id: string;
  name: string;
  unit: string;
  /** Stok inventaris — batas atas penawaran (BR-04). */
  quantity: number;
  valuePerUnit: number;
  categoryName: string;
};

export type BarterComposerData = {
  listing: {
    id: string;
    title: string;
    unit: string;
    imagePath: string | null;
    tradeMode: TradeMode;
    /** Tersedia dikurangi ditahan. */
    quantityAvailable: number;
    /**
     * Nilai acuan per satuan untuk perhitungan. Berasal dari harga pasar
     * kategori (SPEC.md §9.5) — BUKAN `listings.barter_reference_value`, yang
     * tidak pernah boleh sampai ke klien (BR-09).
     */
    referenceValuePerUnit: number;
    referenceSource: string;
    categoryName: string;
  };
  supplier: UserSummary;
  inventory: BarterInventoryOption[];
};

export type ArbiterRecommendation =
  | {
      kind: "adjust_quantity";
      side: "offered" | "requested";
      itemRef: string;
      toQuantity: number;
      reason: string;
    }
  | {
      kind: "add_item";
      suggestedCategory: string;
      approximateValue: number;
      reason: string;
    }
  | {
      kind: "balance_payment";
      amount: number;
      payer: "buyer" | "supplier";
      reason: string;
    }
  | { kind: "none"; reason: string };

/** Keluaran panel arbiter: angka dari kode, penjelasan dari AI (boleh gagal). */
export type ArbiterResult = {
  assessment: BarterAssessment;
  ai: {
    explanation: string;
    recommendation: ArbiterRecommendation;
    pairingNote: string | null;
  } | null;
};
