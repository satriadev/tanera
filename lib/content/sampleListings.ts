import type { ListingPreview } from "@/components/shared/ListingPreviewCard";

/**
 * Contoh panen untuk bagian "Panen terkini" di landing.
 *
 * CONTOH, bukan data nyata. Setelah `/jelajah` dan fungsi `nearby_listings()`
 * dipakai, ganti sumbernya dengan kueri sungguhan — bentuk datanya sudah
 * sama persis, jadi komponennya tidak perlu diubah.
 *
 * Isinya sengaja sejalan dengan `supabase/seed.sql` supaya tampilan landing
 * dan database pengembangan tidak bercerita hal yang berbeda.
 */
export const sampleListings: readonly ListingPreview[] = [
  {
    id: "22222222-2222-4222-8222-000000000001",
    title: "Cabai rawit merah petik pagi",
    categoryName: "Cabai rawit",
    unit: "kg",
    quantityAvailable: 3.5,
    tradeMode: "both",
    pricePerUnit: 105000,
    areaLabel: "Tembalang, Semarang",
    distanceM: 1820,
    supplierName: "Sri Kusuma Dewi",
    supplierTrustScore: 82,
  },
  {
    id: "22222222-2222-4222-8222-000000000008",
    title: "Selada keriting hidroponik",
    categoryName: "Selada",
    unit: "ikat",
    quantityAvailable: 15,
    tradeMode: "sell",
    pricePerUnit: 7000,
    areaLabel: "Pedurungan, Semarang",
    distanceM: 6400,
    supplierName: "Maya Susliati",
    supplierTrustScore: 74,
  },
  {
    id: "22222222-2222-4222-8222-00000000000f",
    title: "Pepaya california",
    categoryName: "Pepaya",
    unit: "kg",
    quantityAvailable: 15,
    tradeMode: "barter",
    pricePerUnit: null,
    areaLabel: "Tembalang, Semarang",
    distanceM: 410,
    supplierName: "Bayu Pradana",
    supplierTrustScore: 79,
  },
  {
    id: "22222222-2222-4222-8222-00000000000a",
    title: "Telur ayam kampung",
    categoryName: "Telur ayam",
    unit: "kg",
    quantityAvailable: 10,
    tradeMode: "both",
    pricePerUnit: 32000,
    areaLabel: "Gunungpati, Semarang",
    distanceM: 12400,
    supplierName: "Joko Anwar",
    supplierTrustScore: 68,
  },
  {
    id: "22222222-2222-4222-8222-000000000004",
    title: "Jahe emprit",
    categoryName: "Jahe",
    unit: "kg",
    quantityAvailable: 6,
    tradeMode: "both",
    pricePerUnit: 32000,
    areaLabel: "Tembalang, Semarang",
    distanceM: 2150,
    supplierName: "Dedi Kusnawo",
    supplierTrustScore: 91,
  },
  {
    id: "22222222-2222-4222-8222-00000000000d",
    title: "Mint dalam pot",
    categoryName: "Mint",
    unit: "pot",
    quantityAvailable: 8,
    tradeMode: "both",
    pricePerUnit: 18000,
    areaLabel: "Candisari, Semarang",
    distanceM: 3900,
    supplierName: "Lina Melati",
    supplierTrustScore: 77,
  },
] as const;
