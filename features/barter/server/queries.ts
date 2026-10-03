import "server-only";

import { STORAGE_BUCKETS, publicStorageUrl } from "@/lib/storage";

import { registerListingForTrade } from "@/features/marketplace";
import { viewerDb } from "@/lib/mock/viewer";
import { toUserSummary } from "@/lib/profile";
import { FALLBACK_NOTICES } from "@/lib/copy";

import type { BarterComposerData } from "../types";

/**
 * Kueri komposer barter.
 *
 * SUMBER DATA SEMENTARA: `lib/mock`. BE:
 *   · listing  : kolom eksplisit TANPA `barter_reference_value` (BR-09)
 *   · nilai acuan per satuan : `get_price_range(category_id)`; bila
 *     `is_internal_fallback`, label sumbernya `nilai acuan internal`
 *     (SPEC.md §9.10)
 *   · inventaris: `inventory_items` milik pengguna (RLS hanya pemilik),
 *     `quantity > 0`
 */

export type BarterComposerResult =
  | { status: "ready"; data: BarterComposerData }
  | { status: "not_found" | "own_listing" | "not_barterable" | "unavailable" };

export async function getBarterComposer(
  listingId: string,
): Promise<BarterComposerResult> {
  const { user, db } = await viewerDb();

  // Listing dari katalog asli belum ada di data tiruan: salin lewat jembatan.
  if (!db.listings.some((l) => l.id === listingId)) {
    await registerListingForTrade(user, listingId);
  }
  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return { status: "not_found" };
  if (listing.supplier_id === user.id) return { status: "own_listing" }; // BR-03
  if (listing.trade_mode === "sell") return { status: "not_barterable" };
  if (listing.status !== "active") return { status: "unavailable" };

  const categoryName = (id: string) =>
    db.categories.find((c) => c.id === id)?.name ?? "Lainnya";

  return {
    status: "ready",
    data: {
      listing: {
        id: listing.id,
        title: listing.title,
        unit: listing.unit,
        imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, listing.image_path),
        tradeMode: listing.trade_mode,
        quantityAvailable: Math.max(
          0,
          listing.quantity_available - listing.quantity_reserved,
        ),
        // Mock memakai nilai yang sama dengan acuan pasar kategori. BE: dari
        // `get_price_range`, bukan dari kolom privat listing.
        referenceValuePerUnit:
          listing.barter_reference_value ?? listing.price_per_unit ?? 0,
        referenceSource: FALLBACK_NOTICES.stalePriceData("hari ini"),
        categoryName: categoryName(listing.category_id),
      },
      supplier: toUserSummary(db.profiles.find((p) => p.id === listing.supplier_id)),
      inventory: db.inventory_items
        .filter((item) => item.owner_id === user.id && item.quantity > 0)
        .map((item) => ({
          id: item.id,
          name: item.name,
          unit: item.unit,
          quantity: item.quantity,
          valuePerUnit: item.reference_value_per_unit,
          categoryName: categoryName(item.category_id),
        })),
    },
  };
}
