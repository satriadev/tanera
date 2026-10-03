/**
 * Tipe domain fitur inventaris.
 *
 * InventoryItem adalah barang barter milik pengguna.
 * Bila linked_listing_id terisi, barang ini terhubung ke listing barter.
 */

import type { ListingUnit } from "@/lib/config/constants";

export type { ListingUnit };

/** Satu item inventaris milik pengguna. */
export type InventoryItem = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  unit: ListingUnit;
  quantity: number;
  referenceValuePerUnit: number;
  imagePath: string | null;
  note: string | null;
  /** Bila ada: item ini berasal dari listing barter. */
  linkedListingId: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};
