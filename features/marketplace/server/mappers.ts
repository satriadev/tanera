import type { ListingPreview } from "@/components/shared/ListingPreviewCard";
import { snapToGrid } from "@/lib/geo";
import { publicStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";
import type {
  ListingSummary,
  MarketplaceDetail,
  MarketplaceMapItem,
  TradeMode,
  ListingStatus,
} from "../types";

/**
 * Memetakan baris hasil fungsi RPC nearby_listings atau kueri listings ke ListingSummary.
 * Menegakkan BR-09: tidak ada barterReferenceValue, dan pricePerUnit bernilai null bila Hanya Barter.
 */
export function mapRowToListingSummary(row: {
  id: string;
  title: string;
  category_id: string;
  category_name?: string | null;
  unit: string;
  quantity_available: number;
  trade_mode: string;
  price_per_unit: number | null;
  harvest_date: string | null;
  area_label: string | null;
  distance_m: number | null;
  image_path?: string | null;
  supplier_id: string;
  supplier_username: string;
  supplier_name: string;
  supplier_trust_score: number;
  created_at: string;
  status?: string;
}): ListingSummary {
  const tradeMode = row.trade_mode as TradeMode;

  return {
    id: row.id,
    title: row.title,
    categoryId: row.category_id,
    categoryName: row.category_name || "Lainnya",
    unit: row.unit,
    quantityAvailable: Number(row.quantity_available),
    tradeMode,
    pricePerUnit: tradeMode === "barter" ? null : row.price_per_unit,
    harvestDate: row.harvest_date,
    areaLabel: row.area_label,
    distanceM: row.distance_m !== null ? Number(row.distance_m) : null,
    status: (row.status as ListingStatus) || "active",
    imagePath: row.image_path || null,
    supplierId: row.supplier_id,
    supplierUsername: row.supplier_username,
    supplierName: row.supplier_name,
    supplierTrustScore: row.supplier_trust_score,
    createdAt: row.created_at,
  };
}

/**
 * Memetakan baris database detail produk ke MarketplaceDetail.
 */
export function mapRowToListingDetail(
  listing: {
    id: string;
    title: string;
    description: string | null;
    category_id: string;
    category?: { id: string; name: string } | null;
    unit: string;
    quantity_available: number;
    quantity_reserved: number;
    trade_mode: string;
    price_per_unit: number | null;
    harvest_date: string | null;
    area_label: string | null;
    status: string;
    images?: { id: string; storage_path: string; sort_order: number }[] | null;
    supplier?: {
      id: string;
      username: string;
      full_name: string;
      avatar_url: string | null;
      trust_score: number;
      area_label: string | null;
      completed_transactions?: number;
    } | null;
    created_at: string;
    updated_at: string;
  },
  distanceM: number | null = null,
): MarketplaceDetail {
  const tradeMode = listing.trade_mode as TradeMode;

  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    categoryId: listing.category_id,
    categoryName: listing.category?.name || "Lainnya",
    unit: listing.unit,
    quantityAvailable:
      Number(listing.quantity_available) - Number(listing.quantity_reserved),
    quantityReserved: Number(listing.quantity_reserved),
    tradeMode,
    pricePerUnit: tradeMode === "barter" ? null : listing.price_per_unit,
    harvestDate: listing.harvest_date,
    areaLabel: listing.area_label,
    distanceM,
    status: listing.status as ListingStatus,
    images: (listing.images || []).map((img) => ({
      id: img.id,
      storagePath: img.storage_path,
      sortOrder: img.sort_order,
    })),
    supplier: {
      id: listing.supplier?.id || "",
      username: listing.supplier?.username || "",
      fullName: listing.supplier?.full_name || "Warga",
      avatarUrl: listing.supplier?.avatar_url || null,
      trustScore: listing.supplier?.trust_score ?? 60,
      // Tanpa angka ini setiap penjual tampil sebagai `Warga Baru` (AUTH-09).
      completedTransactions: listing.supplier?.completed_transactions ?? 0,
      badges: [],
      areaLabel: listing.supplier?.area_label || null,
    },
    reviews: [],
    createdAt: listing.created_at,
    updatedAt: listing.updated_at,
  };
}

/**
 * Memetakan baris listing ke item penanda peta.
 * Pertahanan berlapis: koordinat SELALU di-snap via snapToGrid.
 */
export function mapRowToMapItem(
  summary: ListingSummary,
  approxCoord: { lat: number; lng: number },
): MarketplaceMapItem {
  const snapped = snapToGrid(approxCoord);

  return {
    id: summary.id,
    title: summary.title,
    unit: summary.unit,
    quantityAvailable: summary.quantityAvailable,
    tradeMode: summary.tradeMode,
    pricePerUnit: summary.pricePerUnit,
    imagePath: summary.imagePath,
    areaLabel: summary.areaLabel,
    distanceM: summary.distanceM,
    lat: snapped.lat,
    lng: snapped.lng,
    supplierName: summary.supplierName,
    supplierTrustScore: summary.supplierTrustScore,
  };
}

/**
 * Memetakan baris `latest_public_listings()` ke kartu pratinjau landing.
 * Path foto diubah ke URL publik di sini, karena kartu dirender tanpa
 * pengetahuan bucket.
 */
export function mapRowToListingPreview(row: {
  id: string;
  title: string;
  category_name: string;
  unit: string;
  quantity_available: number;
  trade_mode: string;
  price_per_unit: number | null;
  area_label: string | null;
  image_path: string | null;
  supplier_name: string;
  supplier_trust_score: number;
}): ListingPreview {
  const tradeMode = row.trade_mode as TradeMode;

  return {
    id: row.id,
    title: row.title,
    categoryName: row.category_name,
    unit: row.unit,
    quantityAvailable: Number(row.quantity_available),
    tradeMode,
    pricePerUnit: tradeMode === "barter" ? null : row.price_per_unit,
    areaLabel: row.area_label ?? "Lokasi tidak disebut",
    distanceM: null,
    supplierName: row.supplier_name,
    supplierTrustScore: row.supplier_trust_score,
    imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, row.image_path),
  };
}
