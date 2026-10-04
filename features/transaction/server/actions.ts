"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { newId, nextSequence, nowIso } from "@/lib/mock/db";
import { cancelTransaction as mockCancel, insertMessage } from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { err, ok, type ActionResult } from "@/lib/result";

import { cancelTransactionSchema, startPurchaseSchema } from "../schema";
import { canCancel, canStartPurchase } from "./permissions";

/**
 * Server Action fitur transaksi — lima tahap, urutan tetap (CLAUDE.md).
 *
 * Tahap 4 (mutasi) memakai `lib/mock` selama backend belum hidup. Setiap
 * blok mutasi diberi penanda `BE:` berisi pemanggilan Supabase penggantinya.
 */

export async function cancelTransaction(
  input: unknown,
): Promise<ActionResult<{ penalized: boolean }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = cancelTransactionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const tx = db.transactions.find((t) => t.id === parsed.data.transactionId);
  if (!tx) return err("NOT_FOUND");
  const verdict = canCancel(user.id, tx); // 3
  if (verdict) return err(verdict);

  // 4 — BE: supabase.rpc("cancel_transaction", { p_transaction_id, p_reason })
  const result = mockCancel(db, user.id, tx.id, parsed.data.reason);
  if (result.error) return err(result.error);

  revalidatePath(`/transaksi/${tx.id}`); // 5
  revalidatePath("/transaksi");
  return ok(result.data);
}

/**
 * MKT-08: `Beli` → kuantitas → ringkasan harga → ruang negosiasi.
 *
 * Membuat transaksi `negotiating` dan memastikan ada ruang obrolan untuk
 * pasangan pembeli + listing ini. Harga di sini masih harga listing; harga
 * final dibekukan di dokumen kesepakatan (BR-06).
 */
export async function startPurchase(
  input: unknown,
): Promise<ActionResult<{ threadId: string; transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = startPurchaseSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const listing = db.listings.find((l) => l.id === parsed.data.listingId);
  if (!listing) return err("NOT_FOUND");
  const verdict = canStartPurchase(user.id, listing, parsed.data.quantity); // 3
  if (verdict) return err(verdict);

  // 4 — BE: insert `transactions` lalu upsert `chat_threads` (unik per
  //     listing + pembeli) dan insert pesan sistem. Sebaiknya satu fungsi
  //     Postgres `start_purchase()` agar ketiganya atomik (SPEC.md §6.6).
  let thread = db.chat_threads.find(
    (t) => t.listing_id === listing.id && t.buyer_id === user.id,
  );
  const existing = thread?.transaction_id
    ? db.transactions.find((t) => t.id === thread?.transaction_id)
    : undefined;
  if (
    thread &&
    existing &&
    existing.status !== "completed" &&
    existing.status !== "cancelled"
  ) {
    return ok({ threadId: thread.id, transactionId: existing.id });
  }

  const unitPrice = listing.price_per_unit ?? 0;
  const transactionId = newId();
  db.transactions.push({
    id: transactionId,
    type: "sale",
    status: "negotiating",
    listing_id: listing.id,
    supplier_id: listing.supplier_id,
    buyer_id: user.id,
    quantity: parsed.data.quantity,
    unit_price: unitPrice,
    total_amount: Math.round(parsed.data.quantity * unitPrice),
    service_fee: 0,
    escrow_state: "none",
    current_agreement_id: null,
    cancelled_by: null,
    cancel_reason: null,
    completed_at: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  // Peran trigger `log_transaction_event` saat baris dibuat.
  db.transaction_events.push({
    id: nextSequence(db),
    transaction_id: transactionId,
    from_status: null,
    to_status: "negotiating",
    actor_id: user.id,
    note: null,
    created_at: nowIso(),
  });

  if (!thread) {
    thread = {
      id: newId(),
      listing_id: listing.id,
      supplier_id: listing.supplier_id,
      buyer_id: user.id,
      transaction_id: transactionId,
      last_message_at: null,
      supplier_last_read_at: null,
      buyer_last_read_at: nowIso(),
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.chat_threads.push(thread);
  } else {
    thread.transaction_id = transactionId;
  }

  insertMessage(db, {
    threadId: thread.id,
    senderId: null,
    kind: "system",
    body: `${user.fullName ?? "Pembeli"} memulai pembelian ${parsed.data.quantity} ${listing.unit} ${listing.title}.`,
  });

  revalidatePath("/transaksi"); // 5
  revalidatePath("/obrolan");
  return ok({ threadId: thread.id, transactionId });
}
