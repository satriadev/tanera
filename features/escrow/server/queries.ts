import "server-only";

import { notFound } from "next/navigation";

import { ESCROW_AUTO_RELEASE_HOURS } from "@/lib/config/constants";
import type { MockDb } from "@/lib/mock/db";
import { escrowBalance, payerOf } from "@/lib/mock/rpc";
import { viewerDb } from "@/lib/mock/viewer";
import { formatRupiah } from "@/lib/money";
import type { Tables } from "@/types/database";

import type {
  EscrowSummary,
  PaymentActivity,
  PaymentActivityItem,
  PaymentPageData,
} from "../types";

/**
 * Kueri rekening bersama — DEAL-07, DEAL-08, DEAL-10.
 *
 * SUMBER DATA SEMENTARA: `lib/mock`. BE:
 *   escrow_ledger .select("id, kind, amount, reason, actor_id, created_at")
 *                 .eq("transaction_id", id).order("id")
 *   supabase.rpc("escrow_balance", { p_transaction_id })
 *   payments      .select("provider_order_id, status, method, paid_at")
 *
 * `escrow_state` adalah turunan buku besar. Halaman menampilkan keduanya,
 * tetapi angka saldo SELALU dari `escrow_balance()`, bukan dihitung ulang.
 */

async function load(transactionId: string) {
  const { user, db } = await viewerDb();
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) notFound();
  return { db, viewerId: user.id, tx };
}

function nameOf(db: MockDb, id: string | null): string | null {
  return db.profiles.find((p) => p.id === id)?.full_name ?? null;
}

/** Penerima dana: penjual pada jual-beli; pada barter, pihak yang bukan pembayar. */
function payeeOf(db: MockDb, tx: Tables<"transactions">): string | null {
  const payer = payerOf(db, tx);
  if (!payer) return null;
  return payer === tx.buyer_id ? tx.supplier_id : tx.buyer_id;
}

export async function getEscrowSummary(transactionId: string): Promise<EscrowSummary> {
  const { db, viewerId, tx } = await load(transactionId);

  const payerId = payerOf(db, tx);
  const payeeId = payeeOf(db, tx);
  const balance = escrowBalance(db, tx.id);
  const payment = db.payments
    .filter((p) => p.transaction_id === tx.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  // Hitung mundur 72 jam dimulai saat arah pengantaran yang dibayar ditandai tiba.
  const paidDirection =
    payerId === tx.buyer_id ? "supplier_to_buyer" : "buyer_to_supplier";
  const delivery = db.deliveries.find(
    (d) => d.transaction_id === tx.id && d.direction === paidDirection,
  );
  const arrivedAt =
    delivery?.status === "arrived"
      ? db.delivery_events
          .filter((e) => e.delivery_id === delivery.id && e.status === "arrived")
          .at(-1)?.created_at
      : undefined;

  return {
    transactionId: tx.id,
    type: tx.type,
    status: tx.status,
    state: tx.escrow_state,
    usesEscrow: tx.type === "sale" || tx.total_amount > 0,
    amount: tx.total_amount,
    serviceFee: tx.service_fee,
    payerName: payerId === viewerId ? "Anda" : nameOf(db, payerId),
    payeeName: payeeId === viewerId ? "Anda" : nameOf(db, payeeId),
    viewerIsPayer: payerId === viewerId,
    viewerIsPayee: payeeId === viewerId,
    balance: {
      held: balance.total_held,
      released: balance.total_released,
      fee: balance.total_fee,
      remaining: balance.remaining,
    },
    entries: db.escrow_ledger
      .filter((e) => e.transaction_id === tx.id)
      .sort((a, b) => a.id - b.id)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        amount: e.amount,
        reason: e.reason,
        actorLabel:
          e.actor_id === null
            ? "Sistem"
            : e.actor_id === viewerId
              ? "Anda"
              : (nameOf(db, e.actor_id) ?? "Pengguna"),
        createdAt: e.created_at,
      })),
    autoReleaseAt:
      arrivedAt && tx.escrow_state === "held"
        ? new Date(
            new Date(arrivedAt).getTime() + ESCROW_AUTO_RELEASE_HOURS * 3_600_000,
          ).toISOString()
        : null,
    payment: payment
      ? {
          orderId: payment.provider_order_id,
          status: payment.status,
          method: payment.method,
          paidAt: payment.paid_at,
        }
      : null,
  };
}

export async function getPaymentPage(transactionId: string): Promise<PaymentPageData> {
  const { db, viewerId, tx } = await load(transactionId);
  const listing = db.listings.find((l) => l.id === tx.listing_id);
  const payerId = payerOf(db, tx);
  const payeeId = payeeOf(db, tx);
  const agreement = db.agreements.find((a) => a.id === tx.current_agreement_id);

  const lines: PaymentPageData["lines"] = [];
  if (tx.type === "sale" && tx.quantity !== null && tx.unit_price !== null) {
    lines.push({
      label: listing?.title ?? "Barang",
      detail: `${tx.quantity} ${listing?.unit ?? ""} × ${formatRupiah(tx.unit_price)}`,
    });
  } else if (tx.type === "barter") {
    lines.push({
      label: "Uang penyeimbang barter",
      detail: `Kesepakatan versi ${agreement?.version ?? "-"} · ${listing?.title ?? ""}`,
    });
  }

  let blockedReason: PaymentPageData["blockedReason"] = null;
  if (payerId !== viewerId) blockedReason = "not_payer";
  else if (tx.escrow_state === "held" || tx.escrow_state === "released")
    blockedReason = "already_paid";
  else if (tx.status !== "awaiting_payment") blockedReason = "not_ready";

  return {
    transactionId: tx.id,
    type: tx.type,
    status: tx.status,
    listingTitle: listing?.title ?? "Listing",
    payeeName: nameOf(db, payeeId) ?? "mitra Anda",
    amount: tx.total_amount,
    serviceFee: tx.service_fee,
    lines,
    canPay: blockedReason === null,
    blockedReason,
  };
}

/**
 * Riwayat dana pengguna lintas transaksi — `/pengaturan/pembayaran`.
 *
 * Tiga jenis baris: pembayaran yang Anda lakukan, dana yang masih ditahan
 * untuk Anda, dan dana yang sudah dilepas ke Anda (setelah biaya layanan).
 * Angka "ditahan" dan "diterima" diambil dari buku besar, bukan dihitung
 * dari status transaksi.
 *
 * BE: payments + escrow_ledger yang di-join ke transactions milik pengguna,
 * atau satu RPC `payment_activity()` agar tidak N+1.
 */
export async function getPaymentActivity(): Promise<PaymentActivity> {
  const { user, db } = await viewerDb();
  const items: PaymentActivityItem[] = [];

  for (const tx of db.transactions) {
    if (tx.supplier_id !== user.id && tx.buyer_id !== user.id) continue;
    const payerId = payerOf(db, tx);
    if (!payerId) continue;
    const payeeId = payeeOf(db, tx);
    const title = db.listings.find((l) => l.id === tx.listing_id)?.title ?? "Listing";
    const counterpartId = tx.supplier_id === user.id ? tx.buyer_id : tx.supplier_id;
    const counterpartName = nameOf(db, counterpartId) ?? "Pengguna";

    if (payerId === user.id) {
      for (const payment of db.payments.filter((p) => p.transaction_id === tx.id)) {
        items.push({
          transactionId: tx.id,
          listingTitle: title,
          counterpartName,
          direction: "paid",
          amount: payment.amount,
          paymentStatus: payment.status,
          method: payment.method,
          at: payment.paid_at ?? payment.created_at,
        });
      }
    }

    if (payeeId === user.id) {
      const balance = escrowBalance(db, tx.id);
      const entries = db.escrow_ledger.filter((e) => e.transaction_id === tx.id);
      if (balance.remaining > 0) {
        const heldAt = entries.find(
          (e) => e.kind === "hold" || e.kind === "balance_hold",
        );
        items.push({
          transactionId: tx.id,
          listingTitle: title,
          counterpartName,
          direction: "held",
          amount: balance.remaining,
          paymentStatus: null,
          method: null,
          at: heldAt?.created_at ?? tx.created_at,
        });
      }
      for (const entry of entries.filter(
        (e) => e.kind === "release" || e.kind === "balance_release",
      )) {
        items.push({
          transactionId: tx.id,
          listingTitle: title,
          counterpartName,
          direction: "received",
          amount: entry.amount,
          paymentStatus: null,
          method: null,
          at: entry.created_at,
        });
      }
    }
  }

  items.sort((a, b) => b.at.localeCompare(a.at));
  const total = (direction: PaymentActivityItem["direction"]) =>
    items
      .filter(
        (i) =>
          i.direction === direction &&
          (direction !== "paid" || i.paymentStatus === "paid"),
      )
      .reduce((sum, i) => sum + i.amount, 0);

  return {
    totals: { paid: total("paid"), held: total("held"), received: total("received") },
    items,
  };
}
