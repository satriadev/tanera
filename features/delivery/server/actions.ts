"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { nowIso } from "@/lib/mock/db";
import {
  advanceDelivery as mockAdvance,
  confirmReceipt as mockConfirm,
  recordDeliveryLocation as mockRecordLocation,
  senderOf,
} from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { err, ok, type ActionResult } from "@/lib/result";

import {
  advanceDeliverySchema,
  confirmReceiptSchema,
  markAdviceShownSchema,
  recordDeliveryLocationSchema,
} from "../schema";

/**
 * Server Action pengantaran.
 *
 * BR-02 di sini: TIDAK ADA aksi yang melepas dana. Pelepasan hanya terjadi
 * di dalam `confirm_receipt()` saat SEMUA arah sudah diterima, dan hanya
 * penerima yang dapat memanggilnya untuk arahnya sendiri.
 */

export async function advanceDelivery(
  input: unknown,
): Promise<ActionResult<{ transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = advanceDeliverySchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const delivery = db.deliveries.find((d) => d.id === parsed.data.deliveryId);
  const tx = delivery
    ? db.transactions.find((t) => t.id === delivery.transaction_id)
    : undefined;
  if (!delivery || !tx) return err("NOT_FOUND");
  if (tx.supplier_id !== user.id && tx.buyer_id !== user.id) return err("NOT_FOUND");
  // 3 — LOG-02: hanya pengirim arah ini yang memajukan tahapnya.
  if (senderOf(tx, delivery) !== user.id) return err("DELIVERY_WRONG_ACTOR");

  // 4 — BE: supabase.rpc("advance_delivery", { p_delivery_id, p_to_status, p_note,
  //         p_lat, p_lng, p_accuracy_m }) — lokasi null bila tidak dibagikan.
  //     Bila p_to_status = 'preparing', jadwalkan pipeline cuaca + Saran
  //     Logistik AI di latar (`after()` dari next/server). Kegagalannya TIDAK
  //     boleh menggagalkan perubahan status (SPEC.md §9.4).
  const result = mockAdvance(
    db,
    user.id,
    delivery.id,
    parsed.data.toStatus,
    parsed.data.note.length > 0 ? parsed.data.note : null,
    parsed.data.location,
  );
  if (result.error) return err(result.error);

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok({ transactionId: tx.id });
}

/**
 * LOG-10 — laporan lokasi di tengah pengantaran tanpa mengubah tahap.
 * Selalu opsional: pengantar yang tidak pernah melapor tetap dapat
 * menyelesaikan pengantaran.
 */
export async function recordDeliveryLocation(
  input: unknown,
): Promise<ActionResult<{ transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = recordDeliveryLocationSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const delivery = db.deliveries.find((d) => d.id === parsed.data.deliveryId);
  const tx = delivery
    ? db.transactions.find((t) => t.id === delivery.transaction_id)
    : undefined;
  if (!delivery || !tx) return err("NOT_FOUND");
  if (tx.supplier_id !== user.id && tx.buyer_id !== user.id) return err("NOT_FOUND");
  // 3 — hanya pengantar arah ini, hanya selama pengantaran berjalan.
  if (senderOf(tx, delivery) !== user.id) return err("DELIVERY_WRONG_ACTOR");
  if (!["preparing", "in_transit", "arrived"].includes(delivery.status)) {
    return err("DELIVERY_WRONG_STAGE");
  }

  // 4 — BE: supabase.rpc("record_delivery_location", { p_delivery_id, p_lat, p_lng,
  //         p_accuracy_m, p_note })
  const result = mockRecordLocation(
    db,
    user.id,
    delivery.id,
    parsed.data.location,
    parsed.data.note.length > 0 ? parsed.data.note : null,
  );
  if (result.error) return err(result.error);

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  return ok({ transactionId: tx.id });
}

/** LOG-08 — `Konfirmasi Penerimaan`. Hanya penerima, hanya setelah `Tiba`. */
export async function confirmReceipt(
  input: unknown,
): Promise<ActionResult<{ completed: boolean }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = confirmReceiptSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const tx = db.transactions.find((t) => t.id === parsed.data.transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id))
    return err("NOT_FOUND");

  // 3 — arah yang dikonfirmasi selalu yang DITUJUKAN kepada pemanggil.
  const direction = tx.buyer_id === user.id ? "supplier_to_buyer" : "buyer_to_supplier";
  const delivery = db.deliveries.find(
    (d) => d.transaction_id === tx.id && d.direction === direction,
  );
  if (!delivery) return err("DELIVERY_WRONG_ACTOR");
  if (delivery.status === "received") return err("RECEIPT_ALREADY_CONFIRMED");
  if (delivery.status !== "arrived") return err("DELIVERY_WRONG_STAGE");

  // 4 — BE: supabase.rpc("confirm_receipt", { p_transaction_id })
  const result = mockConfirm(db, user.id, tx.id);
  if (result.error) return err(result.error);

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok({ completed: result.data.status === "completed" });
}

/** LOG-05: pop-up saran tampil SEKALI — dicatat lewat `shown_at`. */
export async function markAdviceShown(input: unknown): Promise<ActionResult> {
  const user = await requireOnboardedUser();

  const parsed = markAdviceShownSchema.safeParse(input);
  if (!parsed.success) return err("VALIDATION_FAILED");

  const db = dbFor(user);
  const advice = db.logistics_advices.find((a) => a.id === parsed.data.adviceId);
  const delivery = advice
    ? db.deliveries.find((d) => d.id === advice.delivery_id)
    : undefined;
  const tx = delivery
    ? db.transactions.find((t) => t.id === delivery.transaction_id)
    : undefined;
  if (!advice || !tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) {
    return err("NOT_FOUND");
  }

  // BE: update logistics_advices set shown_at = now() where id = … and shown_at is null
  advice.shown_at ??= nowIso();
  return ok();
}
