/**
 * Data mock untuk fitur marketplace / jelajah.
 *
 * Dipakai HANYA saat database belum siap. Bentuknya identik dengan tipe domain
 * sehingga peralihan ke DB nyata (RPC nearby_listings) = mengganti isi fungsi kueri,
 * tanpa mengubah komponen antarmuka.
 */

import { snapToGrid } from "@/lib/geo";
import type {
  ListingSummary,
  MarketplaceDetail,
  MarketplaceMapItem,
  MarketplaceSearchParams,
} from "../types";

export type MockListingRecord = {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  quantityReserved: number;
  tradeMode: "sell" | "barter" | "both";
  pricePerUnit: number | null;
  barterReferenceValue: number; // Internal only, never exported to public types
  harvestDate: string | null;
  areaLabel: string;
  distanceM: number;
  lat: number;
  lng: number;
  status: "active" | "paused" | "sold_out" | "archived";
  imagePath: string | null;
  images: { id: string; storagePath: string; sortOrder: number }[];
  supplierId: string;
  supplierUsername: string;
  supplierName: string;
  supplierAvatarUrl: string | null;
  supplierTrustScore: number;
  supplierCompletedTransactions: number;
  supplierBadges: string[];
  reviews: {
    id: string;
    buyerName: string;
    buyerAvatarUrl: string | null;
    rating: number;
    comment: string | null;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

// Titik referensi sekitar Jakarta Selatan (Cilandak / Pasar Minggu)
export const MOCK_USER_APPROX_LOCATION = {
  lat: -6.2952,
  lng: 106.8041,
  areaLabel: "Cilandak Barat, Jakarta Selatan",
};

export const MOCK_CATEGORIES = [
  { id: "cat-cabai", name: "Cabai & Bumbu" },
  { id: "cat-sayur-daun", name: "Sayuran Daun" },
  { id: "cat-sayur-buah", name: "Sayuran Buah" },
  { id: "cat-umbi", name: "Umbi-umbian" },
  { id: "cat-buah", name: "Buah-buahan" },
  { id: "cat-jamur", name: "Jamur" },
  { id: "cat-herbal", name: "Tanaman Herbal" },
  { id: "cat-bibit", name: "Bibit & Benih" },
];

export const mockCatalogListings: MockListingRecord[] = [
  {
    id: "lst-01-cabai-rawit",
    title: "Cabai Rawit Merah Petik Pagi",
    description:
      "Cabai rawit merah segar dipetik langsung pagi ini dari kebun hidroponik atap rumah. Bebas pestisida kimia sintetis, rasa pedas mantap.",
    categoryId: "cat-cabai",
    categoryName: "Cabai & Bumbu",
    unit: "kg",
    quantityAvailable: 12,
    quantityReserved: 1,
    tradeMode: "both",
    pricePerUnit: 52000,
    barterReferenceValue: 52000,
    harvestDate: "2026-10-04",
    areaLabel: "Cilandak, Jakarta Selatan",
    distanceM: 950,
    lat: -6.293,
    lng: 106.802,
    status: "active",
    imagePath: "mock/cabai-merah.webp",
    images: [
      { id: "img-1", storagePath: "mock/cabai-merah.webp", sortOrder: 0 },
      { id: "img-2", storagePath: "mock/cabai-merah-2.webp", sortOrder: 1 },
    ],
    supplierId: "usr-sri",
    supplierUsername: "sri.contoh",
    supplierName: "Sri Wahyuni",
    supplierAvatarUrl: null,
    supplierTrustScore: 82,
    supplierCompletedTransactions: 8,
    supplierBadges: ["Tetangga Terpercaya"],
    reviews: [
      {
        id: "rev-1",
        buyerName: "Rizky Pratama",
        buyerAvatarUrl: null,
        rating: 5,
        comment: "Cabai sangat segar dan segar tahan lama sampai seminggu.",
        createdAt: "2026-09-28T09:12:00Z",
      },
    ],
    createdAt: "2026-10-04T01:15:00Z",
    updatedAt: "2026-10-04T01:15:00Z",
  },
  {
    id: "lst-02-bayam-organik",
    title: "Bayam Hijau Organik Polybag",
    description:
      "Bayam segar hasil pekarangan urban farming. Bersih, renyah, siap dimasak untuk sayur bening keluarga. Dibuka untuk barter bahan pangan atau bibit.",
    categoryId: "cat-sayur-daun",
    categoryName: "Sayuran Daun",
    unit: "ikat",
    quantityAvailable: 25,
    quantityReserved: 0,
    tradeMode: "barter",
    pricePerUnit: null,
    barterReferenceValue: 5000,
    harvestDate: "2026-10-03",
    areaLabel: "Pasar Minggu, Jakarta Selatan",
    distanceM: 2100,
    lat: -6.288,
    lng: 106.825,
    status: "active",
    imagePath: "mock/bayam-hijau.webp",
    images: [{ id: "img-3", storagePath: "mock/bayam-hijau.webp", sortOrder: 0 }],
    supplierId: "usr-bayu",
    supplierUsername: "bayu.contoh",
    supplierName: "Bayu Aji",
    supplierAvatarUrl: null,
    supplierTrustScore: 79,
    supplierCompletedTransactions: 12,
    supplierBadges: ["Tetangga Terpercaya", "Mitra Barter Adil"],
    reviews: [
      {
        id: "rev-2",
        buyerName: "Maya Hydro",
        buyerAvatarUrl: null,
        rating: 5,
        comment: "Barter bayam dengan selada lancar dan daunnya gemuk-gemuk!",
        createdAt: "2026-09-30T14:20:00Z",
      },
    ],
    createdAt: "2026-10-03T16:00:00Z",
    updatedAt: "2026-10-03T16:00:00Z",
  },
  {
    id: "lst-03-tomat-ceri",
    title: "Tomat Ceri Manis Hidroponik",
    description:
      "Tomat ceri merah merekah rasa manis dan segar, cocok untuk salad atau camilan sehat. Ditanam dengan nutrisi AB Mix kualitas pangan.",
    categoryId: "cat-sayur-buah",
    categoryName: "Sayuran Buah",
    unit: "kg",
    quantityAvailable: 8,
    quantityReserved: 0,
    tradeMode: "sell",
    pricePerUnit: 38000,
    barterReferenceValue: 38000,
    harvestDate: "2026-10-04",
    areaLabel: "Pondok Pinang, Kebayoran Lama",
    distanceM: 3400,
    lat: -6.275,
    lng: 106.778,
    status: "active",
    imagePath: "mock/tomat-ceri.webp",
    images: [
      { id: "img-4", storagePath: "mock/tomat-ceri.webp", sortOrder: 0 },
      { id: "img-5", storagePath: "mock/tomat-ceri-pohon.webp", sortOrder: 1 },
    ],
    supplierId: "usr-dedi",
    supplierUsername: "dedi.contoh",
    supplierName: "Dedi Supriyadi",
    supplierAvatarUrl: null,
    supplierTrustScore: 92,
    supplierCompletedTransactions: 24,
    supplierBadges: ["Pilar Komunitas", "Tetangga Terpercaya"],
    reviews: [
      {
        id: "rev-3",
        buyerName: "Sri Wahyuni",
        buyerAvatarUrl: null,
        rating: 5,
        comment: "Tomatnya manis sekali dan kemasannya sangat rapi.",
        createdAt: "2026-10-01T11:05:00Z",
      },
    ],
    createdAt: "2026-10-04T00:30:00Z",
    updatedAt: "2026-10-04T00:30:00Z",
  },
  {
    id: "lst-04-kangkung-akar",
    title: "Kangkung Air Segar Berakar",
    description:
      "Kangkung air panen fresh masih ada akarnya sehingga lebih tahan segar. Tanpa pestisida sintetis, daun tebal dan batang renyah.",
    categoryId: "cat-sayur-daun",
    categoryName: "Sayuran Daun",
    unit: "ikat",
    quantityAvailable: 40,
    quantityReserved: 5,
    tradeMode: "both",
    pricePerUnit: 4500,
    barterReferenceValue: 4500,
    harvestDate: "2026-10-03",
    areaLabel: "Jagakarsa, Jakarta Selatan",
    distanceM: 4800,
    lat: -6.325,
    lng: 106.818,
    status: "active",
    imagePath: "mock/kangkung.webp",
    images: [{ id: "img-6", storagePath: "mock/kangkung.webp", sortOrder: 0 }],
    supplierId: "usr-maya",
    supplierUsername: "maya.contoh",
    supplierName: "Maya Indriani",
    supplierAvatarUrl: null,
    supplierTrustScore: 85,
    supplierCompletedTransactions: 15,
    supplierBadges: ["Tetangga Terpercaya"],
    reviews: [],
    createdAt: "2026-10-03T18:20:00Z",
    updatedAt: "2026-10-03T18:20:00Z",
  },
  {
    id: "lst-05-jamur-tiram",
    title: "Jamur Tiram Putih Segar Media Serbuk Kayu",
    description:
      "Jamur tiram putih baru mekar pagi hari. Bersih dan gemuk, cocok untuk tumisan, krispi, atau sup jamur.",
    categoryId: "cat-jamur",
    categoryName: "Jamur",
    unit: "kg",
    quantityAvailable: 15,
    quantityReserved: 0,
    tradeMode: "sell",
    pricePerUnit: 24000,
    barterReferenceValue: 24000,
    harvestDate: "2026-10-04",
    areaLabel: "Tebet Barat, Jakarta Selatan",
    distanceM: 7100,
    lat: -6.238,
    lng: 106.848,
    status: "active",
    imagePath: "mock/jamur-tiram.webp",
    images: [{ id: "img-7", storagePath: "mock/jamur-tiram.webp", sortOrder: 0 }],
    supplierId: "usr-dedi",
    supplierUsername: "dedi.contoh",
    supplierName: "Dedi Supriyadi",
    supplierAvatarUrl: null,
    supplierTrustScore: 92,
    supplierCompletedTransactions: 24,
    supplierBadges: ["Pilar Komunitas", "Tetangga Terpercaya"],
    reviews: [],
    createdAt: "2026-10-04T02:00:00Z",
    updatedAt: "2026-10-04T02:00:00Z",
  },
  {
    id: "lst-06-bibit-kunyit-hitam",
    title: "Rimpang Bibit Kunyit Hitam Unggul",
    description:
      "Rimpang bibit kunyit hitam siap tanam untuk budidaya herbal pekarangan. Koleksi langka dengan khasiat antioksidan tinggi.",
    categoryId: "cat-herbal",
    categoryName: "Tanaman Herbal",
    unit: "pot",
    quantityAvailable: 6,
    quantityReserved: 0,
    tradeMode: "both",
    pricePerUnit: 65000,
    barterReferenceValue: 65000,
    harvestDate: null,
    areaLabel: "Kebayoran Baru, Jakarta Selatan",
    distanceM: 5200,
    lat: -6.242,
    lng: 106.801,
    status: "active",
    imagePath: "mock/kunyit-hitam.webp",
    images: [{ id: "img-8", storagePath: "mock/kunyit-hitam.webp", sortOrder: 0 }],
    supplierId: "usr-bayu",
    supplierUsername: "bayu.contoh",
    supplierName: "Bayu Aji",
    supplierAvatarUrl: null,
    supplierTrustScore: 79,
    supplierCompletedTransactions: 12,
    supplierBadges: ["Tetangga Terpercaya", "Mitra Barter Adil"],
    reviews: [],
    createdAt: "2026-10-02T10:00:00Z",
    updatedAt: "2026-10-02T10:00:00Z",
  },
  {
    id: "lst-07-singkong-mentega",
    title: "Singkong Mentega Pulen Manis",
    description:
      "Singkong mentega baru digali dari kebun pekarangan. Daging kuning pulen, merekah saat digoreng atau dikukus.",
    categoryId: "cat-umbi",
    categoryName: "Umbi-umbian",
    unit: "kg",
    quantityAvailable: 35,
    quantityReserved: 0,
    tradeMode: "both",
    pricePerUnit: 12000,
    barterReferenceValue: 12000,
    harvestDate: "2026-10-02",
    areaLabel: "Pancoran, Jakarta Selatan",
    distanceM: 6500,
    lat: -6.251,
    lng: 106.839,
    status: "active",
    imagePath: "mock/singkong.webp",
    images: [{ id: "img-9", storagePath: "mock/singkong.webp", sortOrder: 0 }],
    supplierId: "usr-sri",
    supplierUsername: "sri.contoh",
    supplierName: "Sri Wahyuni",
    supplierAvatarUrl: null,
    supplierTrustScore: 82,
    supplierCompletedTransactions: 8,
    supplierBadges: ["Tetangga Terpercaya"],
    reviews: [],
    createdAt: "2026-10-02T08:45:00Z",
    updatedAt: "2026-10-02T08:45:00Z",
  },
  {
    id: "lst-08-jeruk-limau",
    title: "Jeruk Limau Sambal Segar Wangi",
    description:
      "Jeruk limau sambal beraroma harum tajam, banyak airnya. Dipetik dari pohon pot di halaman.",
    categoryId: "cat-buah",
    categoryName: "Buah-buahan",
    unit: "butir",
    quantityAvailable: 80,
    quantityReserved: 10,
    tradeMode: "sell",
    pricePerUnit: 800,
    barterReferenceValue: 800,
    harvestDate: "2026-10-03",
    areaLabel: "Gandaria Utara, Jakarta Selatan",
    distanceM: 2900,
    lat: -6.262,
    lng: 106.793,
    status: "active",
    imagePath: "mock/jeruk-limau.webp",
    images: [{ id: "img-10", storagePath: "mock/jeruk-limau.webp", sortOrder: 0 }],
    supplierId: "usr-maya",
    supplierUsername: "maya.contoh",
    supplierName: "Maya Indriani",
    supplierAvatarUrl: null,
    supplierTrustScore: 85,
    supplierCompletedTransactions: 15,
    supplierBadges: ["Tetangga Terpercaya"],
    reviews: [],
    createdAt: "2026-10-03T14:10:00Z",
    updatedAt: "2026-10-03T14:10:00Z",
  },
];

/**
 * Filter dan pengurutan data mock sesuai parameter pencarian.
 */
export function getMockNearbyListings(params: MarketplaceSearchParams): {
  items: ListingSummary[];
  total: number;
} {
  let filtered = mockCatalogListings.filter((l) => l.status === "active");

  // Filter teks query
  if (params.query) {
    const q = params.query.toLowerCase();
    filtered = filtered.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.categoryName.toLowerCase().includes(q),
    );
  }

  // Filter tradeMode
  if (params.tradeMode && params.tradeMode !== "all") {
    filtered = filtered.filter(
      (l) => l.tradeMode === params.tradeMode || l.tradeMode === "both",
    );
  }

  // Filter categoryId
  if (params.categoryId) {
    filtered = filtered.filter((l) => l.categoryId === params.categoryId);
  }

  // Filter radius dalam meter (maks 25.000 meter per BR-12)
  const maxDistanceM = Math.min(params.radiusKm * 1000, 25000);
  filtered = filtered.filter((l) => l.distanceM <= maxDistanceM);

  // Filter rentang harga (hanya berlaku jika listing memiliki harga)
  if (params.minPrice !== undefined) {
    filtered = filtered.filter(
      (l) => l.pricePerUnit === null || l.pricePerUnit >= (params.minPrice ?? 0),
    );
  }
  if (params.maxPrice !== undefined) {
    filtered = filtered.filter(
      (l) => l.pricePerUnit === null || l.pricePerUnit <= (params.maxPrice ?? 0),
    );
  }

  // Pengurutan
  switch (params.sort) {
    case "cheapest":
      filtered.sort((a, b) => {
        const pa = a.pricePerUnit ?? Number.MAX_SAFE_INTEGER;
        const pb = b.pricePerUnit ?? Number.MAX_SAFE_INTEGER;
        return pa - pb || a.distanceM - b.distanceM;
      });
      break;
    case "newest":
      filtered.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      break;
    case "trust":
      filtered.sort(
        (a, b) =>
          b.supplierTrustScore - a.supplierTrustScore || a.distanceM - b.distanceM,
      );
      break;
    case "nearest":
    default:
      filtered.sort((a, b) => a.distanceM - b.distanceM);
      break;
  }

  const total = filtered.length;
  const offset = (params.page - 1) * params.limit;
  const paginated = filtered.slice(offset, offset + params.limit);

  // Petakan ke ListingSummary (tanpa barterReferenceValue - BR-09)
  const items: ListingSummary[] = paginated.map((l) => ({
    id: l.id,
    title: l.title,
    categoryId: l.categoryId,
    categoryName: l.categoryName,
    unit: l.unit,
    quantityAvailable: l.quantityAvailable - l.quantityReserved,
    tradeMode: l.tradeMode,
    pricePerUnit: l.tradeMode === "barter" ? null : l.pricePerUnit,
    harvestDate: l.harvestDate,
    areaLabel: l.areaLabel,
    distanceM: l.distanceM,
    status: l.status,
    imagePath: l.imagePath,
    supplierId: l.supplierId,
    supplierUsername: l.supplierUsername,
    supplierName: l.supplierName,
    supplierTrustScore: l.supplierTrustScore,
    createdAt: l.createdAt,
  }));

  return { items, total };
}

/**
 * Data mock untuk penanda peta katalog (Fase 8).
 * Titik koordinat selalu di-snap ke grid ±300m via snapToGrid (SPEC.md §9.9).
 */
export function getMockMapListings(
  params: MarketplaceSearchParams,
): MarketplaceMapItem[] {
  const { items } = getMockNearbyListings(params);

  return items.map((item) => {
    const raw = mockCatalogListings.find((l) => l.id === item.id);
    const rawPoint = raw ? { lat: raw.lat, lng: raw.lng } : { lat: -6.295, lng: 106.804 };
    const snapped = snapToGrid(rawPoint);

    return {
      id: item.id,
      title: item.title,
      unit: item.unit,
      quantityAvailable: item.quantityAvailable,
      tradeMode: item.tradeMode,
      pricePerUnit: item.pricePerUnit,
      imagePath: item.imagePath,
      areaLabel: item.areaLabel,
      distanceM: item.distanceM,
      lat: snapped.lat,
      lng: snapped.lng,
      supplierName: item.supplierName,
      supplierTrustScore: item.supplierTrustScore,
    };
  });
}

/**
 * Ambil detail listing berdasarkan id.
 */
export function getMockListingDetail(id: string): MarketplaceDetail | null {
  const raw = mockCatalogListings.find((l) => l.id === id);
  if (!raw) return null;

  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    categoryId: raw.categoryId,
    categoryName: raw.categoryName,
    unit: raw.unit,
    quantityAvailable: raw.quantityAvailable - raw.quantityReserved,
    quantityReserved: raw.quantityReserved,
    tradeMode: raw.tradeMode,
    pricePerUnit: raw.tradeMode === "barter" ? null : raw.pricePerUnit,
    harvestDate: raw.harvestDate,
    areaLabel: raw.areaLabel,
    distanceM: raw.distanceM,
    status: raw.status,
    images: raw.images,
    supplier: {
      id: raw.supplierId,
      username: raw.supplierUsername,
      fullName: raw.supplierName,
      avatarUrl: raw.supplierAvatarUrl,
      trustScore: raw.supplierTrustScore,
      completedTransactions: raw.supplierCompletedTransactions,
      badges: raw.supplierBadges,
      areaLabel: raw.areaLabel,
    },
    reviews: raw.reviews,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
