/**
 * Data mock untuk fitur listing.
 *
 * Dipakai HANYA saat database belum siap. Bentuknya identik dengan tipe domain
 * sehingga peralihan ke DB nyata = mengganti isi fungsi query, bukan halaman.
 *
 * Di produksi: tidak pernah dipakai (queries.ts menggunakan Supabase).
 */

import type { ListingSummary, OwnListing, ListingDetail } from "../types";

const MOCK_IMAGES = [
  {
    id: "img-1",
    storagePath: "mock-user-id/cabai-merah-1.jpg",
    sortOrder: 0,
  },
];

export const mockListings: OwnListing[] = [
  {
    id: "listing-mock-1",
    title: "Cabai Merah Segar Panen Hari Ini",
    description: "Cabai merah hidroponik, bebas pestisida, segar dipanen pagi ini.",
    categoryId: "cat-cabai",
    unit: "kg",
    quantityAvailable: 15,
    quantityReserved: 2,
    tradeMode: "both",
    pricePerUnit: 48000,
    barterReferenceValue: 48000,
    harvestDate: "2026-10-04",
    status: "active",
    images: MOCK_IMAGES,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "listing-mock-2",
    title: "Bayam Organik Segar",
    description: "Bayam ditanam di polybag, tanpa pupuk kimia.",
    categoryId: "cat-sayur-daun",
    unit: "ikat",
    quantityAvailable: 30,
    quantityReserved: 0,
    tradeMode: "barter",
    pricePerUnit: null,
    barterReferenceValue: 4000,
    harvestDate: "2026-10-03",
    status: "active",
    images: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "listing-mock-3",
    title: "Tomat Ceri Hidroponik",
    description: null,
    categoryId: "cat-sayur-buah",
    unit: "kg",
    quantityAvailable: 5,
    quantityReserved: 0,
    tradeMode: "sell",
    pricePerUnit: 35000,
    barterReferenceValue: null,
    harvestDate: null,
    status: "paused",
    images: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function getMockOwnListings(): OwnListing[] {
  return mockListings;
}

export function getMockOwnListing(id: string): OwnListing | null {
  return mockListings.find((l) => l.id === id) ?? null;
}

/** Versi publik — tanpa barterReferenceValue */
export function getMockListingSummaries(): ListingSummary[] {
  return mockListings.map((l) => ({
    id: l.id,
    title: l.title,
    categoryId: l.categoryId,
    categoryName: "Sayuran",
    unit: l.unit,
    quantityAvailable: l.quantityAvailable - l.quantityReserved,
    tradeMode: l.tradeMode,
    pricePerUnit: l.tradeMode === "barter" ? null : l.pricePerUnit,
    harvestDate: l.harvestDate,
    areaLabel: "Cilandak, Jakarta Selatan",
    distanceM: 1200,
    status: l.status,
    imagePath: l.images[0]?.storagePath ?? null,
    supplierId: "mock-user-id",
    supplierUsername: "sri.contoh",
    supplierName: "Sri Wahyuni",
    supplierTrustScore: 78,
    createdAt: l.createdAt,
  }));
}

export function getMockListingDetail(id: string): ListingDetail | null {
  const own = mockListings.find((l) => l.id === id);
  if (!own) return null;
  return {
    id: own.id,
    title: own.title,
    description: own.description,
    categoryId: own.categoryId,
    categoryName: "Sayuran",
    unit: own.unit,
    quantityAvailable: own.quantityAvailable - own.quantityReserved,
    tradeMode: own.tradeMode,
    pricePerUnit: own.tradeMode === "barter" ? null : own.pricePerUnit,
    harvestDate: own.harvestDate,
    areaLabel: "Cilandak, Jakarta Selatan",
    distanceM: 1200,
    status: own.status,
    images: own.images,
    supplierId: "mock-user-id",
    supplierUsername: "sri.contoh",
    supplierName: "Sri Wahyuni",
    supplierAvatarUrl: null,
    supplierTrustScore: 78,
    supplierBadges: [],
    createdAt: own.createdAt,
    updatedAt: own.updatedAt,
  };
}
