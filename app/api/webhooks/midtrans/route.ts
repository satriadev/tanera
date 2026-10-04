import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { serverEnv } from "@/lib/config/env";
import {
  isValidSignature,
  midtransStatusSchema,
  parseGrossAmount,
  paymentNotificationArgs,
  toPaymentStatus,
} from "@/lib/integrations/payment/midtrans";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Notifikasi pembayaran Midtrans — DEAL-07.
 *
 * Satu-satunya jalur yang menahan dana (`awaiting_payment → paid_in_escrow`).
 * Urutan pemeriksaan:
 *   1. token rahasia di URL (`?token=MIDTRANS_WEBHOOK_SECRET`) — menyaring
 *      permintaan acak sebelum menyentuh apa pun
 *   2. skema isi notifikasi (Zod)
 *   3. `signature_key` = SHA512(order_id + status_code + gross_amount + server_key)
 *   4. `record_payment_notification()` — idempoten, mencocokkan nominal
 *      dengan tagihan, lalu `hold_escrow()` bila lunas
 *
 * Kode 2xx menghentikan percobaan ulang Midtrans; 5xx memintanya mencoba lagi.
 * Notifikasi yang ditolak karena isinya (bukan karena kita gagal) dijawab
 * 200 agar tidak diulang tanpa henti, tetapi dicatat.
 *
 * URL yang didaftarkan di dashboard Midtrans (Settings > Payment >
 * Notification URL): `https://<domain>/api/webhooks/midtrans?token=<secret>`.
 */

export const dynamic = "force-dynamic";

function hasValidToken(request: Request): boolean {
  const secret = serverEnv.MIDTRANS_WEBHOOK_SECRET;
  // Tanpa secret (hanya mungkin di non-produksi) signature tetap diperiksa.
  if (!secret) return true;
  const received = Buffer.from(new URL(request.url).searchParams.get("token") ?? "");
  const expected = Buffer.from(secret);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(request: Request) {
  if (!hasValidToken(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = midtransStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }
  const notification = parsed.data;

  if (!isValidSignature(notification)) {
    logger.warn("webhook.midtrans: signature tidak valid", {
      orderId: notification.order_id,
    });
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  const status = toPaymentStatus(notification);
  const amount = parseGrossAmount(notification.gross_amount);
  if (status === null || amount === null) {
    logger.info("webhook.midtrans: status diabaikan", {
      orderId: notification.order_id,
      transactionStatus: notification.transaction_status,
    });
    return NextResponse.json({ ok: true, ignored: true });
  }

  const supabase = createAdminClient();
  const { error } = await supabase.rpc(
    "record_payment_notification",
    paymentNotificationArgs({
      orderId: notification.order_id,
      status,
      grossAmount: amount,
      providerTransactionId: notification.transaction_id ?? null,
      method: notification.payment_type ?? null,
      // Hanya kolom yang sudah tervalidasi, bukan seluruh isi permintaan.
      raw: notification,
    }),
  );

  if (error) {
    // Order tak dikenal (mis. notifikasi uji dari dashboard) atau nominal
    // tidak cocok: tidak akan berubah bila diulang.
    if (error.code === "P0002" || error.code === "23514") {
      logger.error("webhook.midtrans: notifikasi ditolak", {
        orderId: notification.order_id,
        code: error.code,
      });
      return NextResponse.json({ ok: true, ignored: true });
    }
    logger.error("webhook.midtrans: gagal mencatat", {
      orderId: notification.order_id,
      code: error.code,
    });
    return NextResponse.json({ error: "record_failed" }, { status: 500 });
  }

  logger.info("webhook.midtrans: dicatat", { orderId: notification.order_id, status });
  return NextResponse.json({ ok: true });
}
