import type { InventoryItem } from "../types";
import type { SessionUser } from "@/lib/auth/session";

/** Apakah pengguna boleh mengubah/menghapus item ini? */
export function canEditInventoryItem(_user: SessionUser, item: InventoryItem): boolean {
  return !item.linkedListingId; // Item yang terhubung listing diubah lewat form listing
}

/** Pesan untuk item yang tidak bisa diubah langsung. */
export const LINKED_ITEM_EDIT_MESSAGE =
  "Barang ini terhubung ke listing barter. Perubahan dilakukan melalui listing, bukan dari inventaris.";
