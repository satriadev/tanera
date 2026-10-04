import "server-only";

import type { ErrorCode } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { Tables } from "@/types/database";

import type { TradeData, TradeDelivery } from "./data";

/**
 * Pembantu murni di atas data yang dimuat `loadTradeData`.
 * Aturan yang sama ditegakkan ulang oleh fungsi Postgres; di sini hanya untuk
 * menampilkan keadaan yang tepat.
 */

/** Pihak yang wajib membayar: pembeli pada jual-beli, pembayar penyeimbang pada barter. */
export function payerOf(db: TradeData, tx: Tables<"transactions">): string | null {
  if (tx.type === "sale") return tx.buyer_id;
  return (
    db.barter_offers.find((o) => o.transaction_id === tx.id)?.balance_payer_id ?? null
  );
}

/** Pengirim sebuah arah pengantaran. */
export function senderOf(
  tx: Pick<Tables<"transactions">, "supplier_id" | "buyer_id">,
  delivery: Pick<TradeDelivery, "direction">,
): string {
  return delivery.direction === "supplier_to_buyer" ? tx.supplier_id : tx.buyer_id;
}

/** Saldo rekening bersama satu transaksi — padanan `escrow_balance()`. */
export function escrowBalance(db: TradeData, transactionId: string) {
  const entries = db.escrow_ledger.filter((e) => e.transaction_id === transactionId);
  const sum = (kinds: string[]) =>
    entries.filter((e) => kinds.includes(e.kind)).reduce((acc, e) => acc + e.amount, 0);
  const totalHeld = sum(["hold", "balance_hold"]);
  const totalReleased = sum(["release", "balance_release"]);
  const totalFee = sum(["fee"]);
  return {
    total_held: totalHeld,
    total_released: totalReleased,
    total_fee: totalFee,
    remaining: totalHeld - totalReleased - totalFee,
  };
}

/**
 * Error Postgres dari RPC → kode error domain.
 *
 * Fungsi domain melempar dengan SQLSTATE yang konsisten; pesan mentahnya
 * TIDAK pernah diteruskan ke klien (SPEC.md §6.9). `overrides` memetakan
 * SQLSTATE tertentu ke kode yang lebih spesifik untuk aksi pemanggil.
 */
export function rpcErrorCode(
  context: string,
  error: { code?: string; message?: string } | null,
  overrides: Partial<Record<string, ErrorCode>> = {},
): ErrorCode {
  const code = error?.code ?? "";
  const mapped =
    overrides[code] ??
    (
      {
        "42501": "FORBIDDEN", // insufficient_privilege
        TB403: "USER_BLOCKED", // AUTH-10, migrasi 20261004001100_user_blocks.sql
        P0002: "NOT_FOUND", // no_data_found
        "23514": "VALIDATION_FAILED", // check_violation
        "23001": "TRANSACTION_INVALID_TRANSITION", // restrict_violation
        "23505": "VALIDATION_FAILED", // unique_violation
        "22P02": "NOT_FOUND", // invalid_text_representation (ID bukan UUID)
      } as Record<string, ErrorCode>
    )[code];
  if (!mapped) logger.error(`${context} gagal`, { code });
  else logger.warn(`${context} ditolak`, { code });
  return mapped ?? "UNKNOWN";
}
