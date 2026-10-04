"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { callCronRoute } from "@/lib/cron";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode, senderOf } from "@/lib/trade/helpers";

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
 *
 * Tahap 3 diperiksa terhadap baris yang dibaca lewat RLS; fungsi Postgres
 * menegakkan aturan yang sama sekali lagi secara atomik.
 */

const DELIVERY_ERRORS = {
  "42501": "DELIVERY_WRONG_ACTOR",
  "23001": "DELIVERY_WRONG_STAGE",
} as const;

/** Pengantaran + transaksinya, hanya bila pemanggil pihak transaksi (RLS). */
async function loadDelivery(deliveryId: string) {
  const supabase = await createClient();
  const { data: delivery } = await supabase
    .from("deliveries")
    .select("id, transaction_id, direction, status")
    .eq("id", deliveryId)
    .maybeSingle();
  if (!delivery) return null;
  const { data: tx } = await supabase
    .from("transactions")
    .select("id, supplier_id, buyer_id")
    .eq("id", delivery.transaction_id)
    .maybeSingle();
  return tx ? { supabase, delivery, tx } : null;
}

export async function advanceDelivery(
  input: unknown,
): Promise<ActionResult<{ transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = advanceDeliverySchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const loaded = await loadDelivery(parsed.data.deliveryId);
  if (!loaded) return err("NOT_FOUND");
  const { supabase, delivery, tx } = loaded;
  // 3 — LOG-02: hanya pengirim arah ini yang memajukan tahapnya.
  if (senderOf(tx, delivery) !== user.id) return err("DELIVERY_WRONG_ACTOR");

  // 4 — lokasi opsional; di-snap ±300 m di dalam fungsi sebelum disimpan.
  const location = parsed.data.location;
  const { error } = await supabase.rpc("advance_delivery", {
    p_delivery_id: delivery.id,
    p_to_status: parsed.data.toStatus,
    p_note: parsed.data.note || undefined,
    p_lat: location?.lat,
    p_lng: location?.lng,
    p_accuracy_m: location?.accuracyM,
  });
  if (error) return err(rpcErrorCode("delivery.advance", error, DELIVERY_ERRORS));

  // Masuk `Diproses` → cuaca + Saran Logistik AI di latar, setelah respons
  // terkirim. Kegagalannya TIDAK menggagalkan perubahan tahap (SPEC.md §9.4);
  // cron harian menangkap yang terlewat.
  if (parsed.data.toStatus === "preparing") {
    after(() => callCronRoute(`/api/cron/logistics-advice?deliveryId=${delivery.id}`));
  }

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

  const loaded = await loadDelivery(parsed.data.deliveryId);
  if (!loaded) return err("NOT_FOUND");
  const { supabase, delivery, tx } = loaded;
  // 3 — hanya pengantar arah ini, hanya selama pengantaran berjalan.
  if (senderOf(tx, delivery) !== user.id) return err("DELIVERY_WRONG_ACTOR");
  if (!["preparing", "in_transit", "arrived"].includes(delivery.status)) {
    return err("DELIVERY_WRONG_STAGE");
  }

  const { error } = await supabase.rpc("record_delivery_location", {
    // 4
    p_delivery_id: delivery.id,
    p_lat: parsed.data.location.lat,
    p_lng: parsed.data.location.lng,
    p_accuracy_m: parsed.data.location.accuracyM,
    p_note: parsed.data.note || undefined,
  });
  if (error) return err(rpcErrorCode("delivery.recordLocation", error, DELIVERY_ERRORS));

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

  const supabase = await createClient();
  const { data: tx } = await supabase
    .from("transactions")
    .select("id, supplier_id, buyer_id")
    .eq("id", parsed.data.transactionId)
    .maybeSingle();
  if (!tx) return err("NOT_FOUND");

  // 3 — arah yang dikonfirmasi selalu yang DITUJUKAN kepada pemanggil.
  const direction = tx.buyer_id === user.id ? "supplier_to_buyer" : "buyer_to_supplier";
  const { data: delivery } = await supabase
    .from("deliveries")
    .select("id, status")
    .eq("transaction_id", tx.id)
    .eq("direction", direction)
    .maybeSingle();
  if (!delivery) return err("DELIVERY_WRONG_ACTOR");
  if (delivery.status === "received") return err("RECEIPT_ALREADY_CONFIRMED");
  if (delivery.status !== "arrived") return err("DELIVERY_WRONG_STAGE");

  const { data: status, error } = await supabase.rpc("confirm_receipt", {
    // 4
    p_transaction_id: tx.id,
  });
  if (error) return err(rpcErrorCode("delivery.confirmReceipt", error, DELIVERY_ERRORS));

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok({ completed: status === "completed" });
}

/** LOG-05: pop-up saran tampil SEKALI — dicatat lewat `shown_at`. */
export async function markAdviceShown(input: unknown): Promise<ActionResult> {
  await requireOnboardedUser(); // 1

  const parsed = markAdviceShownSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  // 3 — kebijakan `logistics_advices_update_shown` membatasi ke pihak
  //     transaksi; baris milik orang lain tidak terbaca dan tidak berubah.
  const supabase = await createClient();
  const { error } = await supabase
    .from("logistics_advices")
    .update({ shown_at: new Date().toISOString() }) // 4
    .eq("id", parsed.data.adviceId)
    .is("shown_at", null);
  if (error) return err(rpcErrorCode("delivery.markAdviceShown", error));
  return ok();
}
