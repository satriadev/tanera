import type { OwnListing } from "../types";
import type { SessionUser } from "@/lib/auth/session";

/** Apakah pengguna boleh mengedit listing ini? */
export function canEditListing(user: SessionUser, listing: OwnListing): boolean {
  return listing.status !== "archived" && listing.status !== "sold_out";
}

/**
 * Apakah kuantitas baru diizinkan?
 * Tidak boleh di bawah quantity_reserved — stok yang sudah terikat kesepakatan.
 */
export function canChangeQuantity(listing: OwnListing, newQty: number): boolean {
  return newQty >= listing.quantityReserved;
}
