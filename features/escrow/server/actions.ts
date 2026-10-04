"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { createPaymentAndSimulateWebhook, payerOf } from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { err, ok, type ActionResult } from "@/lib/result";

import { payTransactionSchema } from "../schema";

/**
 * Pembayaran ke rekening bersama — DEAL-07.
 *
 * BE (Midtrans Snap):
 *   1. insert `payments` status `pending` dengan `provider_order_id` unik
 *   2. minta token Snap dari `lib/integrations/payment/` (server-only)
 *   3. kembalikan `{ snapToken }`; klien membuka `window.snap.pay(token)`
 *   4. dana ditahan HANYA oleh webhook terverifikasi →
 *      `app/api/webhooks/midtrans/route.ts` → `hold_escrow()`
 * Server Action ini TIDAK PERNAH memanggil `hold_escrow()` sendiri.
 *
 * Mock: langkah 1–4 diringkas jadi satu, agar alur dapat dicoba tanpa
 * gateway. Gagal membuat tagihan → transaksi tetap `awaiting_payment` dan
 * tombol `Bayar Sekarang` tetap ada (SPEC.md §9.10).
 */
export async function payTransaction(
  input: unknown,
): Promise<ActionResult<{ transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = payTransactionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const tx = db.transactions.find((t) => t.id === parsed.data.transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id))
    return err("NOT_FOUND");
  if (payerOf(db, tx) !== user.id) return err("FORBIDDEN"); // 3
  if (tx.escrow_state === "held" || tx.escrow_state === "released") {
    return err("PAYMENT_ALREADY_PAID");
  }

  // 4 — BE: lihat langkah di atas.
  const result = createPaymentAndSimulateWebhook(db, user.id, tx.id, "qris");
  if (result.error)
    return err(result.error === "FORBIDDEN" ? "FORBIDDEN" : "PAYMENT_CREATE_FAILED");

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok({ transactionId: tx.id });
}
