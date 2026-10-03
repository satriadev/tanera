import "server-only";

import type { SessionUser } from "@/lib/auth/session";
import { registerExternalListing } from "@/lib/mock/bridge";

import { getListingTradeSnapshot } from "./queries";

/**
 * Menyiapkan listing katalog agar dapat dibeli, ditanyakan, atau dibarter
 * lewat modul transaksi (yang masih memakai data tiruan — lihat
 * `lib/mock/bridge.ts`). Mengembalikan `false` bila listing tidak ada atau
 * tidak dapat dilihat pengguna.
 *
 * BE: hapus fungsi ini bersama `lib/mock/`.
 */
export async function registerListingForTrade(
  user: SessionUser,
  listingId: string,
): Promise<boolean> {
  const listing = await getListingTradeSnapshot(listingId, user.id);
  if (!listing) return false;

  const cover = [...listing.images].sort((a, b) => a.sortOrder - b.sortOrder)[0];
  registerExternalListing(user, {
    id: listing.id,
    title: listing.title,
    categoryId: listing.categoryId,
    categoryName: listing.categoryName,
    unit: listing.unit,
    quantityAvailable: listing.quantityAvailable,
    quantityReserved: listing.quantityReserved,
    tradeMode: listing.tradeMode,
    pricePerUnit: listing.pricePerUnit,
    barterReferenceValue: listing.barterReferenceValue,
    status: listing.status,
    areaLabel: listing.areaLabel,
    harvestDate: listing.harvestDate,
    imagePath: cover?.storagePath ?? null,
    supplier: {
      id: listing.supplier.id,
      username: listing.supplier.username,
      fullName: listing.supplier.fullName,
      avatarUrl: listing.supplier.avatarUrl,
      areaLabel: listing.supplier.areaLabel,
      trustScore: listing.supplier.trustScore,
      completedTransactions: listing.supplier.completedTransactions,
    },
  });
  return true;
}
