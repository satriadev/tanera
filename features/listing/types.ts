/**
 * Tipe domain fitur listing.
 *
 * Tipe publik (ListingSummary, ListingDetail) TIDAK pernah memuat
 * barterReferenceValue — lihat BR-09 dan SPEC.md §6.5.
 * Hanya OwnListing (untuk form ubah milik sendiri) yang memuat kolom itu.
 */

import type { TradeMode, ListingStatus } from "@/types/domain";

export type { TradeMode, ListingStatus };

/** Satu baris di daftar katalog atau daftar panen sendiri. */
export type ListingSummary = {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  tradeMode: TradeMode;
  /** null bila Hanya Barter (BR-09) */
  pricePerUnit: number | null;
  harvestDate: string | null;
  areaLabel: string | null;
  distanceM: number | null;
  status: ListingStatus;
  imagePath: string | null;
  supplierId: string;
  supplierUsername: string;
  supplierName: string;
  supplierTrustScore: number;
  createdAt: string;
};

/** Detail lengkap listing untuk halaman produk. */
export type ListingDetail = {
  id: string;
  title: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  tradeMode: TradeMode;
  /** null bila Hanya Barter (BR-09) */
  pricePerUnit: number | null;
  harvestDate: string | null;
  areaLabel: string | null;
  distanceM: number | null;
  status: ListingStatus;
  images: { id: string; storagePath: string; sortOrder: number }[];
  supplierId: string;
  supplierUsername: string;
  supplierName: string;
  supplierAvatarUrl: string | null;
  supplierTrustScore: number;
  supplierBadges: string[];
  createdAt: string;
  updatedAt: string;
};

/**
 * Listing milik sendiri — untuk form ubah.
 * SATU-SATUNYA tipe yang memuat barterReferenceValue.
 * Jangan pernah kirim ke klien publik.
 */
export type OwnListing = {
  id: string;
  title: string;
  description: string | null;
  categoryId: string;
  unit: string;
  quantityAvailable: number;
  quantityReserved: number;
  tradeMode: TradeMode;
  pricePerUnit: number | null;
  /** Nilai acuan internal — tidak pernah ke klien publik (BR-09) */
  barterReferenceValue: number | null;
  harvestDate: string | null;
  status: ListingStatus;
  images: { id: string; storagePath: string; sortOrder: number }[];
  createdAt: string;
  updatedAt: string;
};
