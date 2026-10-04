import { NextResponse } from "next/server";

import {
  PAYMENT_RECONCILE_MIN_AGE_MINUTES,
  PAYMENT_UNKNOWN_EXPIRE_HOURS,
} from "@/lib/config/constants";
import { isAuthorizedCronRequest } from "@/lib/cron";
import {
  fetchTransactionStatus,
  parseGrossAmount,
  toPaymentStatus,
} from "@/lib/integrations/payment/midtrans";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Rekonsiliasi pembayaran — SPEC.md §9.10 ("webhook tidak sampai").
 *
 * Pembayaran `pending` yang lebih tua dari 15 menit dicek ke Status API
 * Midtrans, lalu dicatat lewat `record_payment_notification()` — fungsi yang
 * sama dengan webhook, sehingga hasilnya identik dan idempoten.
 * Tagihan yang tidak pernah dikenal Midtrans (Snap ditutup sebelum memilih
 * metode) ditandai `expired` setelah 24 jam.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BATCH = 100;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const now = Date.now();
  const { data: payments, error } = await supabase
    .from("payments")
    .select("provider_order_id, amount, created_at")
    .eq("status", "pending")
    .lt(
      "created_at",
      new Date(now - PAYMENT_RECONCILE_MIN_AGE_MINUTES * 60_000).toISOString(),
    )
    .gt("created_at", new Date(now - 7 * 24 * 3_600_000).toISOString())
    .order("created_at")
    .limit(BATCH);
  if (error) {
    logger.error("cron.payment-reconcile: gagal membaca pembayaran", {
      code: error.code,
    });
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }

  let updated = 0;
  let failed = 0;
  for (const payment of payments) {
    const remote = await fetchTransactionStatus(payment.provider_order_id);
    if (remote === null) {
      failed += 1;
      continue;
    }

    let status: ReturnType<typeof toPaymentStatus>;
    let amount: number | null;
    let raw: unknown = null;
    if (remote === "unknown") {
      const ageHours = (now - new Date(payment.created_at).getTime()) / 3_600_000;
      if (ageHours < PAYMENT_UNKNOWN_EXPIRE_HOURS) continue;
      status = "expired";
      amount = payment.amount;
    } else {
      status = toPaymentStatus(remote);
      amount = parseGrossAmount(remote.gross_amount);
      raw = remote;
    }
    if (status === null || status === "pending" || amount === null) continue;

    const { error: rpcError } = await supabase.rpc(
      "record_payment_notification" as never,
      {
        p_order_id: payment.provider_order_id,
        p_status: status,
        p_gross_amount: amount,
        p_provider_transaction_id:
          remote === "unknown" ? null : (remote.transaction_id ?? null),
        p_method: remote === "unknown" ? null : (remote.payment_type ?? null),
        p_raw: raw,
      } as never,
    );
    if (rpcError) {
      failed += 1;
      logger.warn("cron.payment-reconcile: satu pembayaran gagal dicatat", {
        orderId: payment.provider_order_id,
        code: rpcError.code,
      });
    } else {
      updated += 1;
    }
  }

  logger.info("cron.payment-reconcile selesai", {
    checked: payments.length,
    updated,
    failed,
  });
  return NextResponse.json({ checked: payments.length, updated, failed });
}
