/**
 * Tipe domain fitur marketplace / jelajah.
 *
 * Tipe publik (ListingSummary, MarketplaceDetail) TIDAK pernah memuat
 * barterReferenceValue — lihat BR-09 dan SPEC.md §6.5.
 */

import type { ListingSummary } from "@/features/listing";
import type { TradeMode, ListingStatus, UserSummary } from "@/types/domain";

export type { ListingSummary, TradeMode, ListingStatus };

export type MarketplaceSort = "nearest" | "cheapest" | "newest" | "trust";

export type MarketplaceSearchParams = {
  query?: string;
  tradeMode?: TradeMode | "all";
  categoryId?: string;
  radiusKm: number;
  minPrice?: number;
  maxPrice?: number;
  sort: MarketplaceSort;
  page: number;
  limit: number;
};

export type ListingReview = {
  id: string;
  buyerName: string;
  buyerAvatarUrl: string | null;
  rating: number; // 1-5
  comment: string | null;
  createdAt: string;
};

/** Detail produk untuk halaman /jelajah/[listingId] */
export type MarketplaceDetail = {
  id: string;
  title: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  quantityReserved: number;
  tradeMode: TradeMode;
  /** null bila Hanya Barter (BR-09) */
  pricePerUnit: number | null;
  harvestDate: string | null;
  areaLabel: string | null;
  distanceM: number | null;
  status: ListingStatus;
  images: { id: string; storagePath: string; sortOrder: number }[];
  supplier: Pick<
    UserSummary,
    "id" | "username" | "fullName" | "avatarUrl" | "trustScore"
  > & {
    completedTransactions: number;
    badges: string[];
    areaLabel: string | null;
  };
  reviews: ListingReview[];
  createdAt: string;
  updatedAt: string;
};

/** Item data untuk penanda peta katalog (Fase 8) */
export type MarketplaceMapItem = {
  id: string;
  title: string;
  unit: string;
  quantityAvailable: number;
  tradeMode: TradeMode;
  pricePerUnit: number | null;
  imagePath: string | null;
  areaLabel: string | null;
  distanceM: number | null;
  lat: number;
  lng: number;
  supplierName: string;
  supplierTrustScore: number;
};
