import type { Database } from "@/types/database";
import type { ListingSummary, ListingDetail, OwnListing } from "../types";

type ListingRow = Database["public"]["Tables"]["listings"]["Row"];
type ListingImageRow = Database["public"]["Tables"]["listing_images"]["Row"];

type NearbyListingRow = {
  id: string;
  title: string;
  category_id: string;
  category_name: string;
  unit: string;
  quantity_available: number;
  trade_mode: "sell" | "barter" | "both";
  price_per_unit: number | null;
  harvest_date: string | null;
  area_label: string | null;
  distance_m: number | null;
  status?: "active";
  image_path: string | null;
  supplier_id: string;
  supplier_username: string;
  supplier_name: string;
  supplier_trust_score: number;
  created_at: string;
};

/** Baris hasil nearby_listings RPC → ListingSummary */
export function mapNearbyRowToSummary(row: NearbyListingRow): ListingSummary {
  return {
    id: row.id,
    title: row.title,
    categoryId: row.category_id,
    categoryName: row.category_name,
    unit: row.unit,
    quantityAvailable: Number(row.quantity_available),
    tradeMode: row.trade_mode,
    // BR-09: Hanya Barter → tidak ada harga publik
    pricePerUnit: row.trade_mode === "barter" ? null : row.price_per_unit,
    harvestDate: row.harvest_date,
    areaLabel: row.area_label,
    distanceM: row.distance_m,
    status: "active",
    imagePath: row.image_path,
    supplierId: row.supplier_id,
    supplierUsername: row.supplier_username,
    supplierName: row.supplier_name,
    supplierTrustScore: row.supplier_trust_score,
    createdAt: row.created_at,
  };
}

/** Baris listing + profil supplier → ListingDetail */
export function mapRowToDetail(
  row: ListingRow & {
    category_name: string;
    distance_m: number | null;
    images: ListingImageRow[];
    supplier_username: string;
    supplier_name: string;
    supplier_avatar_url: string | null;
    supplier_trust_score: number;
    supplier_badges: string[];
  },
): ListingDetail {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    unit: row.unit,
    quantityAvailable: Number(row.quantity_available) - Number(row.quantity_reserved),
    tradeMode: row.trade_mode,
    // BR-09: barter-only → tidak ada harga publik
    pricePerUnit: row.trade_mode === "barter" ? null : row.price_per_unit,
    harvestDate: row.harvest_date,
    areaLabel: row.area_label,
    distanceM: row.distance_m,
    status: row.status,
    images: row.images.map((img) => ({
      id: img.id,
      storagePath: img.storage_path,
      sortOrder: img.sort_order,
    })),
    supplierId: row.supplier_id,
    supplierUsername: row.supplier_username,
    supplierName: row.supplier_name,
    supplierAvatarUrl: row.supplier_avatar_url,
    supplierTrustScore: row.supplier_trust_score,
    supplierBadges: row.supplier_badges,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Baris listing milik sendiri → OwnListing.
 * SATU-SATUNYA tempat barterReferenceValue dimuat.
 * Jangan kirim ke klien publik.
 */
export function mapRowToOwnListing(
  row: ListingRow & {
    images: ListingImageRow[];
  },
): OwnListing {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    unit: row.unit,
    quantityAvailable: Number(row.quantity_available),
    quantityReserved: Number(row.quantity_reserved),
    tradeMode: row.trade_mode,
    pricePerUnit: row.price_per_unit,
    barterReferenceValue: row.barter_reference_value,
    harvestDate: row.harvest_date,
    status: row.status,
    images: row.images.map((img) => ({
      id: img.id,
      storagePath: img.storage_path,
      sortOrder: img.sort_order,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
