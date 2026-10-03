import "server-only";

import type { ErrorCode } from "@/lib/errors";
import type { Tables } from "@/types/database";

/**
 * Otorisasi domain kesepakatan — tahap 3 Server Action. `null` = boleh.
 */

type Tx = Pick<
  Tables<"transactions">,
  "supplier_id" | "buyer_id" | "status" | "current_agreement_id"
>;

export function canCreateAgreement(userId: string, tx: Tx): ErrorCode | null {
  if (userId !== tx.supplier_id && userId !== tx.buyer_id) return "AGREEMENT_NOT_PARTY";
  if (tx.status !== "negotiating") return "TRANSACTION_INVALID_TRANSITION";
  return null;
}

export function canReviseAgreement(
  userId: string,
  tx: Tx,
  base: Pick<Tables<"agreements">, "id" | "state" | "transaction_id">,
): ErrorCode | null {
  if (userId !== tx.supplier_id && userId !== tx.buyer_id) return "AGREEMENT_NOT_PARTY";
  if (base.state === "locked") return "AGREEMENT_ALREADY_LOCKED";
  // Hanya versi yang sedang berlaku yang boleh direvisi; versi lama sudah diganti.
  if (base.state !== "pending_signatures" || tx.current_agreement_id !== base.id) {
    return "AGREEMENT_SUPERSEDED";
  }
  if (tx.status !== "agreement_pending") return "TRANSACTION_INVALID_TRANSITION";
  return null;
}

/**
 * BR-01 ditegakkan `sign_agreement()`; pemeriksaan di sini memberi pesan yang
 * jelas sebelum memanggil database, bukan menggantikannya.
 */
export function canSignAgreement(
  userId: string,
  tx: Tx,
  agreement: Pick<Tables<"agreements">, "id" | "state">,
  alreadySigned: boolean,
): ErrorCode | null {
  if (userId !== tx.supplier_id && userId !== tx.buyer_id) return "AGREEMENT_NOT_PARTY";
  if (agreement.state === "locked") return "AGREEMENT_ALREADY_LOCKED";
  if (
    agreement.state !== "pending_signatures" ||
    tx.current_agreement_id !== agreement.id
  ) {
    return "AGREEMENT_SUPERSEDED";
  }
  if (alreadySigned) return "AGREEMENT_ALREADY_SIGNED";
  return null;
}
