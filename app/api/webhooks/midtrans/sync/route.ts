import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import {
  fetchTransactionStatus,
  parseGrossAmount,
  paymentNotificationArgs,
  toPaymentStatus,
} from "@/lib/integrations/payment/midtrans";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Verifikasi pembayaran saat pembeli kembali dari Snap — pelengkap webhook.
 *
 * Callback Snap di peramban TIDAK dipercaya: rute ini hanya memakainya
 * sebagai pemicu untuk bertanya langsung ke Status API Midtrans (server
 * key), lalu mencatat hasilnya lewat `record_payment_notification()` —
 * fungsi yang sama dengan webhook dan cron rekonsiliasi, idempoten, dan
 * mencocokkan nominal dengan tagihan. Tanpa ini status menunggu webhook
 * (bisa terlambat) atau cron (baru setelah 15 menit), dan pembeli melihat
 * `Bayar Sekarang` lagi setelah membayar.
 *
 * Hanya pihak pembayar transaksi itu yang dapat memicunya.
 */

export const dynamic = "force-dynamic";

const inputSchema = z.object({ transactionId: z.string().uuid() });

type SyncStatus = "paid" | "pending" | "failed" | "expired" | "unchanged";

export async function POST(request: Request) {
  // 1. Autentikasi
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, code: "UNAUTHENTICATED" }, { status: 401 });
  }

  // 2. Validasi
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: "VALIDATION_FAILED" }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: "VALIDATION_FAILED" }, { status: 400 });
  }
  const { transactionId } = parsed.data;

  // 3. Otorisasi — dengan sesi pengguna, bukan service role.
  const supabase = await createClient();
  const { data: payer } = await supabase.rpc("transaction_payer", {
    p_transaction_id: transactionId,
  });
  if (payer !== user.id) {
    return NextResponse.json({ ok: false, code: "FORBIDDEN" }, { status: 403 });
  }

  // 4. Tagihan terakhir yang masih menunggu, lalu tanya Midtrans.
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select("provider_order_id")
    .eq("transaction_id", transactionId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!payment) {
    return NextResponse.json({ ok: true, status: "unchanged" satisfies SyncStatus });
  }

  const remote = await fetchTransactionStatus(payment.provider_order_id);
  if (remote === null || remote === "unknown") {
    return NextResponse.json({ ok: true, status: "pending" satisfies SyncStatus });
  }
  const status = toPaymentStatus(remote);
  const amount = parseGrossAmount(remote.gross_amount);
  if (status === null || status === "pending" || amount === null) {
    return NextResponse.json({ ok: true, status: "pending" satisfies SyncStatus });
  }

  const { error } = await admin.rpc(
    "record_payment_notification",
    paymentNotificationArgs({
      orderId: payment.provider_order_id,
      status,
      grossAmount: amount,
      providerTransactionId: remote.transaction_id ?? null,
      method: remote.payment_type ?? null,
      raw: remote,
    }),
  );
  if (error) {
    logger.error("webhook.midtrans.sync: gagal mencatat", {
      orderId: payment.provider_order_id,
      code: error.code,
    });
    return NextResponse.json({ ok: false, code: "UNKNOWN" }, { status: 500 });
  }

  logger.info("webhook.midtrans.sync: dicatat", {
    orderId: payment.provider_order_id,
    status,
  });
  const result: SyncStatus =
    status === "paid" ? "paid" : status === "expired" ? "expired" : "failed";
  return NextResponse.json({ ok: true, status: result });
}
