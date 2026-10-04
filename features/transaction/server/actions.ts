"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import { cancelTransactionSchema, startPurchaseSchema } from "../schema";
import { canCancel, canStartPurchase } from "./permissions";

/**
 * Server Action fitur transaksi — lima tahap, urutan tetap (CLAUDE.md).
 *
 * Tahap 3 diperiksa di sini terhadap baris yang dibaca lewat RLS; tahap 4
 * adalah RPC Postgres yang menegakkan aturan yang sama sekali lagi secara
 * atomik (`cancel_transaction`, `start_purchase`).
 */

export async function cancelTransaction(
  input: unknown,
): Promise<ActionResult<{ penalized: boolean }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = cancelTransactionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data: tx } = await supabase
    .from("transactions")
    .select("id, supplier_id, buyer_id, status, escrow_state")
    .eq("id", parsed.data.transactionId)
    .maybeSingle();
  if (!tx) return err("NOT_FOUND");
  const verdict = canCancel(user.id, tx); // 3
  if (verdict) return err(verdict);

  // Penalti BR-10 berlaku bila kesepakatan sudah terkunci.
  const { count: lockedCount } = await supabase
    .from("agreements")
    .select("id", { count: "exact", head: true })
    .eq("transaction_id", tx.id)
    .eq("state", "locked");

  const { error } = await supabase.rpc("cancel_transaction", {
    // 4
    p_transaction_id: tx.id,
    p_reason: parsed.data.reason,
  });
  if (error) {
    return err(
      rpcErrorCode("transaction.cancel", error, {
        "23001": "TRANSACTION_CANCEL_NOT_ALLOWED",
      }),
    );
  }

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok({ penalized: (lockedCount ?? 0) > 0 });
}

/**
 * MKT-08: `Beli` → kuantitas → ringkasan harga → ruang negosiasi.
 *
 * `start_purchase` membuat transaksi `negotiating`, ruang obrolan (satu per
 * pembeli + listing), pesan sistem, dan notifikasi penjual dalam satu
 * transaksi database. Ruang yang masih punya transaksi berjalan dipakai
 * ulang. Harga final dibekukan di dokumen kesepakatan (BR-06).
 */
export async function startPurchase(
  input: unknown,
): Promise<ActionResult<{ threadId: string; transactionId: string; reused: boolean }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = startPurchaseSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select(
      "id, supplier_id, status, trade_mode, price_per_unit, quantity_available, quantity_reserved",
    )
    .eq("id", parsed.data.listingId)
    .maybeSingle();
  if (!listing) return err("LISTING_NOT_ACTIVE");
  const verdict = canStartPurchase(user.id, listing, parsed.data.quantity); // 3
  if (verdict) return err(verdict);

  // `start_purchase` memakai ulang transaksi yang masih berjalan untuk
  // pasangan pembeli + listing ini; kuantitas baru diabaikan. Pengguna perlu
  // diberi tahu, jadi transaksi berjalan dicatat lebih dulu.
  const { data: open } = await supabase
    .from("transactions")
    .select("id")
    .eq("listing_id", listing.id)
    .eq("buyer_id", user.id)
    .not("status", "in", "(completed,cancelled)")
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase.rpc("start_purchase", {
    // 4
    p_listing_id: listing.id,
    p_quantity: parsed.data.quantity,
  });
  const row = (data as { transaction_id: string; thread_id: string }[] | null)?.[0];
  if (error || !row) {
    return err(
      rpcErrorCode("transaction.startPurchase", error, {
        "23514": "LISTING_INSUFFICIENT_QUANTITY",
        P0002: "LISTING_NOT_ACTIVE",
      }),
    );
  }

  revalidatePath("/transaksi"); // 5
  revalidatePath("/obrolan");
  return ok({
    threadId: row.thread_id,
    transactionId: row.transaction_id,
    reused: open?.id === row.transaction_id,
  });
}
