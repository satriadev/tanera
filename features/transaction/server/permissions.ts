import "server-only";

import type { ErrorCode } from "@/lib/errors";
import type { Tables } from "@/types/database";

import { CANCELLABLE_STATUSES } from "../utils";

/**
 * Otorisasi domain fitur transaksi — tahap 3 Server Action.
 *
 * Mengembalikan kode error bila DITOLAK, `null` bila boleh. RLS di database
 * adalah lapis kedua, bukan pengganti pemeriksaan ini (SPEC.md §6.1).
 */

export function isParty(
  userId: string,
  tx: Pick<Tables<"transactions">, "supplier_id" | "buyer_id">,
): boolean {
  return tx.supplier_id === userId || tx.buyer_id === userId;
}

export function canCancel(
  userId: string,
  tx: Pick<
    Tables<"transactions">,
    "supplier_id" | "buyer_id" | "status" | "escrow_state"
  >,
): ErrorCode | null {
  if (!isParty(userId, tx)) return "NOT_FOUND";
  // Dana yang sudah ditahan tidak punya jalur kembali (SPEC.md §3.1).
  if (tx.escrow_state === "held") return "ESCROW_CANCEL_NOT_ALLOWED";
  if (!CANCELLABLE_STATUSES.includes(tx.status)) return "TRANSACTION_CANCEL_NOT_ALLOWED";
  return null;
}

export function canStartPurchase(
  userId: string,
  listing: Pick<
    Tables<"listings">,
    | "supplier_id"
    | "status"
    | "trade_mode"
    | "price_per_unit"
    | "quantity_available"
    | "quantity_reserved"
  >,
  quantity: number,
): ErrorCode | null {
  if (listing.supplier_id === userId) return "LISTING_OWN_ITEM"; // BR-03
  if (listing.status !== "active") return "LISTING_NOT_ACTIVE";
  if (listing.trade_mode === "barter" || listing.price_per_unit === null) {
    return "PURCHASE_NOT_ALLOWED";
  }
  if (quantity > listing.quantity_available - listing.quantity_reserved) {
    return "LISTING_INSUFFICIENT_QUANTITY";
  }
  return null;
}
