"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import {
  createSnapToken,
  newOrderId,
  snapScriptUrl,
} from "@/lib/integrations/payment/midtrans";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import { payTransactionSchema } from "../schema";

/**
 * Pembayaran ke rekening bersama — DEAL-07 (Midtrans Snap).
 *
 *   1. `create_payment()` membuat baris `payments` `pending` dengan
 *      `provider_order_id` unik; nominal SELALU dari transaksi
 *   2. minta token Snap dari `lib/integrations/payment/midtrans.ts`
 *   3. kembalikan token; klien membuka `window.snap.pay(token)`
 *   4. dana ditahan HANYA oleh notifikasi terverifikasi →
 *      `app/api/webhooks/midtrans/route.ts` → `hold_escrow()`
 *
 * Server Action ini TIDAK PERNAH menahan atau melepas dana sendiri. Gagal
 * membuat tagihan → transaksi tetap `awaiting_payment` dan tombol
 * `Bayar Sekarang` tetap ada (SPEC.md §9.10).
 */
export async function payTransaction(
  input: unknown,
): Promise<ActionResult<{ snapToken: string; snapScriptUrl: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = payTransactionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data: tx } = await supabase
    .from("transactions")
    .select("id, listing_id, supplier_id, buyer_id, status, escrow_state")
    .eq("id", parsed.data.transactionId)
    .maybeSingle();
  if (!tx) return err("NOT_FOUND");

  // 3 — hanya pihak pembayar, hanya saat menunggu pembayaran.
  const { data: payerId } = await supabase.rpc(
    "transaction_payer" as never,
    {
      p_transaction_id: tx.id,
    } as never,
  );
  if (payerId !== user.id) return err("FORBIDDEN");
  if (tx.escrow_state === "held" || tx.escrow_state === "released") {
    return err("PAYMENT_ALREADY_PAID");
  }
  if (tx.status !== "awaiting_payment") return err("TRANSACTION_INVALID_TRANSITION");

  // 4
  const orderId = newOrderId(tx.id);
  const { data: rows, error } = await supabase.rpc(
    "create_payment" as never,
    {
      p_transaction_id: tx.id,
      p_order_id: orderId,
    } as never,
  );
  const payment = (rows as { payment_id: string; amount: number }[] | null)?.[0];
  if (error || !payment) {
    return err(
      rpcErrorCode("escrow.createPayment", error, {
        "23001": "TRANSACTION_INVALID_TRANSITION",
      }),
    );
  }

  const { data: listings } = await supabase.rpc(
    "trade_listings" as never,
    {
      p_ids: [tx.listing_id],
    } as never,
  );
  const title = (listings as { title: string }[] | null)?.[0]?.title;

  const snapToken = await createSnapToken({
    orderId,
    amount: payment.amount,
    itemName: title ?? "Transaksi Tanera",
    customer: { firstName: user.fullName ?? "Warga Tanera", email: user.email },
  });
  if (!snapToken) return err("PAYMENT_CREATE_FAILED");

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  return ok({ snapToken, snapScriptUrl: snapScriptUrl() });
}
