import "server-only";

import { STORAGE_BUCKETS, publicStorageUrl } from "@/lib/storage";

import { notFound } from "next/navigation";

import { REVIEW_WINDOW_DAYS } from "@/lib/config/constants";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { loadTradeData, type TradeData } from "@/lib/trade/data";
import { payerOf, senderOf } from "@/lib/trade/helpers";
import type { Tables } from "@/types/database";

import type {
  PurchaseListing,
  TransactionCounts,
  TransactionDetail,
  TransactionListFilter,
  TransactionListItem,
  TransactionStage,
} from "../types";
import {
  buildStages,
  CANCELLABLE_STATUSES,
  describeNextStep,
  stageIndexOf,
  tabOf,
  type NextStepInput,
} from "../utils";
import {
  counterpartIdOf,
  toCounterpart,
  toTransactionEvent,
  viewerRoleOf,
} from "./mappers";

/**
 * Kueri fitur transaksi. Sumber data: Supabase lewat `loadTradeData`
 * (kueri batch, RLS pihak transaksi).
 *
 * Transaksi milik orang lain → `notFound()` (SPEC.md §4.10), tidak pernah 403.
 */

function nextStepInputOf(
  db: TradeData,
  tx: Tables<"transactions">,
  viewerId: string,
): NextStepInput {
  const counterpartId = counterpartIdOf(tx, viewerId);
  const counterpart = db.profiles.find((p) => p.id === counterpartId);
  const agreement = db.agreements.find((a) => a.id === tx.current_agreement_id);
  const viewerSigned = agreement
    ? db.agreement_signatures.some(
        (s) => s.agreement_id === agreement.id && s.signer_id === viewerId,
      )
    : false;
  const payerId = payerOf(db, tx);
  const thread = db.chat_threads.find((t) => t.transaction_id === tx.id);
  const hasReview = db.reviews.some((r) => r.transaction_id === tx.id);
  const reviewWindowOpen = tx.completed_at
    ? Date.now() - new Date(tx.completed_at).getTime() < REVIEW_WINDOW_DAYS * 86_400_000
    : false;

  return {
    transactionId: tx.id,
    threadId: thread?.id ?? null,
    type: tx.type,
    status: tx.status,
    viewerRole: viewerRoleOf(tx, viewerId),
    counterpartName: counterpart?.full_name ?? "mitra Anda",
    totalAmount: tx.total_amount,
    agreementVersion: agreement?.version ?? null,
    viewerSigned,
    payerIsViewer: payerId === viewerId,
    payerName: db.profiles.find((p) => p.id === payerId)?.full_name ?? null,
    deliveries: db.deliveries
      .filter((d) => d.transaction_id === tx.id)
      .map((d) => ({
        status: d.status,
        method: d.method,
        viewerIsSender: senderOf(tx, d) === viewerId,
      })),
    hasReview,
    reviewWindowOpen,
    cancelledByViewer: tx.cancelled_by === viewerId,
    cancelReason: tx.cancel_reason,
  };
}

function toListItem(
  db: TradeData,
  tx: Tables<"transactions">,
  viewerId: string,
): TransactionListItem {
  const listing = db.listings.find((l) => l.id === tx.listing_id);
  const counterpart = db.profiles.find((p) => p.id === counterpartIdOf(tx, viewerId));
  const input = nextStepInputOf(db, tx, viewerId);

  return {
    id: tx.id,
    type: tx.type,
    status: tx.status,
    viewerRole: input.viewerRole,
    counterpart: toCounterpart(counterpart),
    listing: {
      id: tx.listing_id,
      title: listing?.title ?? "Listing tidak tersedia",
      imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, listing?.image_path),
    },
    quantity: tx.quantity,
    unit: listing?.unit ?? "",
    totalAmount: tx.total_amount,
    nextStep: describeNextStep(input),
    threadId: input.threadId,
    updatedAt: tx.updated_at,
  };
}

export async function listTransactions(filter: TransactionListFilter): Promise<{
  items: TransactionListItem[];
  counts: TransactionCounts;
}> {
  const { user, db } = await loadTradeData();

  const mine = db.transactions
    .filter((tx) => tx.supplier_id === user.id || tx.buyer_id === user.id)
    .filter((tx) => {
      if (filter.role === "beli") return tx.buyer_id === user.id;
      if (filter.role === "jual") return tx.supplier_id === user.id;
      return true;
    })
    .filter((tx) => {
      if (filter.type === "jual-beli") return tx.type === "sale";
      if (filter.type === "barter") return tx.type === "barter";
      return true;
    })
    .map((tx) => toListItem(db, tx, user.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const counts: TransactionCounts = {
    "perlu-tindakan": 0,
    berjalan: 0,
    selesai: 0,
    dibatalkan: 0,
  };
  for (const item of mine) counts[tabOf(item.status, item.nextStep)] += 1;

  return {
    items: mine.filter((item) => tabOf(item.status, item.nextStep) === filter.tab),
    counts,
  };
}

/** Jumlah transaksi yang menunggu tindakan pengguna — untuk lencana navigasi. */
export async function countTransactionsNeedingAction(): Promise<number> {
  const { counts } = await listTransactions({
    tab: "perlu-tindakan",
    role: "semua",
    type: "semua",
  });
  return counts["perlu-tindakan"];
}

export async function getTransactionDetail(
  transactionId: string,
): Promise<TransactionDetail> {
  const { user, db } = await loadTradeData({ transactionIds: [transactionId] });

  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) notFound();

  const item = toListItem(db, tx, user.id);
  const events = db.transaction_events
    .filter((e) => e.transaction_id === tx.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const payerId = payerOf(db, tx);
  const usesEscrow = tx.type === "sale" || tx.total_amount > 0;
  const agreementLocked = db.agreements.some(
    (a) => a.transaction_id === tx.id && a.state === "locked",
  );

  // Waktu tiap tahap besar dicapai, dibaca dari jejak peristiwa.
  const firstAt = (statuses: string[]) =>
    events.find((e) => statuses.includes(e.to_status))?.created_at;
  const reached: Partial<Record<TransactionStage["key"], string>> = {
    negotiation: firstAt(["negotiating"]) ?? tx.created_at,
    agreement: firstAt(["agreement_pending"]),
    payment: firstAt(["awaiting_payment"]),
    delivery: firstAt(["paid_in_escrow", "preparing"]),
    done: firstAt(["completed"]),
  };
  const stages = buildStages(usesEscrow, reached);
  const beforeCancel =
    tx.status === "cancelled"
      ? ([...events].reverse().find((e) => e.to_status === "cancelled")?.from_status ??
        null)
      : null;

  // Kontak & alamat mitra hanya setelah kesepakatan terkunci (SPEC.md §9.9).
  const contact = agreementLocked ? await getCounterpartyContact(tx.id) : null;
  const hasReview = db.reviews.some((r) => r.transaction_id === tx.id);
  const reviewWindowOpen = tx.completed_at
    ? Date.now() - new Date(tx.completed_at).getTime() < REVIEW_WINDOW_DAYS * 86_400_000
    : false;

  return {
    ...item,
    unitPrice: tx.unit_price,
    serviceFee: tx.service_fee,
    escrowState: tx.escrow_state,
    agreementLocked,
    payerIsViewer: payerId === user.id,
    usesEscrow,
    cancelReason: tx.cancel_reason,
    cancelledByViewer: tx.cancelled_by === user.id,
    completedAt: tx.completed_at,
    createdAt: tx.created_at,
    stages,
    currentStageIndex: stageIndexOf(tx.status, stages, beforeCancel),
    events: events.map((e) =>
      toTransactionEvent(
        e,
        db.profiles.find((p) => p.id === e.actor_id),
        user.id,
      ),
    ),
    contact,
    canCancel: CANCELLABLE_STATUSES.includes(tx.status) && tx.escrow_state !== "held",
    canReview:
      tx.status === "completed" &&
      tx.type === "sale" &&
      tx.buyer_id === user.id &&
      !hasReview &&
      reviewWindowOpen,
    hasReview,
    deliveries: db.deliveries
      .filter((d) => d.transaction_id === tx.id)
      .map((d) => ({
        id: d.id,
        direction: d.direction,
        method: d.method,
        status: d.status,
        viewerIsSender: senderOf(tx, d) === user.id,
      })),
  };
}

/**
 * Ringkasan transaksi yang terikat pada satu ruang obrolan — dipakai panel
 * samping obrolan. `null` bila ruang belum punya transaksi.
 */
export async function getTransactionForThread(
  threadId: string,
): Promise<TransactionListItem | null> {
  const { user, db } = await loadTradeData({ threadIds: [threadId] });
  const thread = db.chat_threads.find((t) => t.id === threadId);
  if (!thread || (thread.supplier_id !== user.id && thread.buyer_id !== user.id))
    return null;
  const tx = db.transactions.find((t) => t.id === thread.transaction_id);
  return tx ? toListItem(db, tx, user.id) : null;
}

/**
 * Data dialog `Beli` (MKT-08). Mengembalikan `null` bila listing tidak dapat
 * dibeli pengguna ini: tidak aktif, hanya barter, atau milik sendiri (BR-03).
 */
export async function getPurchaseListing(
  listingId: string,
): Promise<PurchaseListing | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select(
      "id, supplier_id, title, unit, trade_mode, price_per_unit, status, quantity_available, quantity_reserved",
    )
    .eq("id", listingId)
    .maybeSingle();
  if (!listing || listing.status !== "active") return null;
  if (listing.supplier_id === user.id) return null;
  if (listing.trade_mode === "barter" || listing.price_per_unit === null) return null;

  return {
    id: listing.id,
    title: listing.title,
    unit: listing.unit,
    pricePerUnit: listing.price_per_unit,
    quantityAvailable: listing.quantity_available - listing.quantity_reserved,
  };
}

/** `get_counterparty_address` — terbuka hanya setelah kesepakatan `locked`. */
async function getCounterpartyContact(
  transactionId: string,
): Promise<TransactionDetail["contact"]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_counterparty_address", {
    p_transaction_id: transactionId,
  });
  const row = data?.[0];
  if (error || !row) return null;
  return { fullName: row.full_name, phone: row.phone, address: row.address_detail };
}
