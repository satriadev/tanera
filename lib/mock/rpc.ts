import "server-only";

import type { ErrorCode } from "@/lib/errors";
import type { Json, Tables } from "@/types/database";
import type { DeliveryStatus } from "@/types/domain";

import { newId, nextSequence, nowIso, setTransactionStatus, type MockDb } from "./db";
import { fillDeliveryPoints, snappedGeoPoint } from "./places";
import { forecastJson } from "./seed";

/**
 * Tiruan fungsi Postgres — HAPUS bersama `lib/mock/`.
 *
 * Setiap fungsi di sini mencerminkan satu fungsi di
 * `supabase/migrations/20261003002000_functions.sql` dengan aturan yang sama
 * (BR-01, BR-02, BR-08, urutan tahap pengantaran, dst). Saat backend hidup,
 * pemanggilan diganti satu-satu:
 *
 *   mockRpc.signAgreement(db, me, id)   →  supabase.rpc("sign_agreement", {...})
 *
 * Fungsi tanpa padanan RPC (membuat transaksi, mengirim pesan, membuat
 * kesepakatan pertama) adalah `insert` biasa yang dilindungi RLS — ditandai
 * `// BE: insert` di pemanggilnya.
 *
 * Kegagalan dikembalikan sebagai `ErrorCode`, bukan dilempar — sama seperti
 * Server Action memetakan error Postgres ke kode domain.
 */

export type RpcResult<T> = { data: T; error: null } | { data: null; error: ErrorCode };

function ok<T>(data: T): RpcResult<T> {
  return { data, error: null };
}

function fail<T>(code: ErrorCode): RpcResult<T> {
  return { data: null, error: code };
}

function profileName(db: MockDb, id: string | null): string {
  return db.profiles.find((p) => p.id === id)?.full_name ?? "Warga Tanera";
}

/** Pesan sistem di ruang obrolan transaksi — dicatat agar riwayat negosiasi utuh. */
export function postSystemMessage(db: MockDb, transactionId: string, body: string) {
  const thread = db.chat_threads.find((t) => t.transaction_id === transactionId);
  if (!thread) return;
  insertMessage(db, { threadId: thread.id, senderId: null, kind: "system", body });
}

export function insertMessage(
  db: MockDb,
  input: {
    threadId: string;
    senderId: string | null;
    kind: Tables<"chat_messages">["kind"];
    body?: string | null;
    attachmentPath?: string | null;
    agreementId?: string | null;
  },
): Tables<"chat_messages"> {
  const createdAt = nowIso();
  const row: Tables<"chat_messages"> = {
    id: newId(),
    thread_id: input.threadId,
    sender_id: input.senderId,
    kind: input.kind,
    body: input.body ?? null,
    attachment_path: input.attachmentPath ?? null,
    agreement_id: input.agreementId ?? null,
    created_at: createdAt,
  };
  db.chat_messages.push(row);

  // Peran trigger `chat_messages_touch_thread`.
  const thread = db.chat_threads.find((t) => t.id === input.threadId);
  if (thread) {
    thread.last_message_at = createdAt;
    thread.updated_at = createdAt;
    if (input.senderId === thread.supplier_id) thread.supplier_last_read_at = createdAt;
    if (input.senderId === thread.buyer_id) thread.buyer_last_read_at = createdAt;
  }
  return row;
}

/* --- Kesepakatan ---------------------------------------------------------- */

/** BE: insert `agreements` + update `transactions.status` (RLS pihak transaksi). */
export function createAgreement(
  db: MockDb,
  me: string,
  input: {
    transactionId: string;
    terms: Json;
    deliveryMethod: Tables<"agreements">["delivery_method"];
    scheduledAt: string | null;
    note: string | null;
    totals: {
      quantity: number | null;
      unitPrice: number | null;
      totalAmount: number;
      serviceFee: number;
    };
  },
): RpcResult<{ agreementId: string; version: number }> {
  const tx = db.transactions.find((t) => t.id === input.transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("AGREEMENT_NOT_PARTY");
  if (tx.status !== "negotiating") return fail("TRANSACTION_INVALID_TRANSITION");

  const id = newId();
  const version =
    Math.max(
      0,
      ...db.agreements.filter((a) => a.transaction_id === tx.id).map((a) => a.version),
    ) + 1;

  db.agreements.push({
    id,
    transaction_id: tx.id,
    version,
    state: "pending_signatures",
    terms: input.terms,
    delivery_method: input.deliveryMethod,
    scheduled_at: input.scheduledAt,
    note: input.note,
    created_by: me,
    locked_at: null,
    superseded_by: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });

  applyTotals(tx, input.totals);
  tx.current_agreement_id = id;
  setTransactionStatus(db, tx, "agreement_pending", me);
  return ok({ agreementId: id, version });
}

/** Padanan `revise_agreement()`. */
export function reviseAgreement(
  db: MockDb,
  me: string,
  input: {
    agreementId: string;
    terms: Json;
    deliveryMethod: Tables<"agreements">["delivery_method"];
    scheduledAt: string | null;
    note: string | null;
    totals: {
      quantity: number | null;
      unitPrice: number | null;
      totalAmount: number;
      serviceFee: number;
    };
  },
): RpcResult<{ agreementId: string; version: number }> {
  const old = db.agreements.find((a) => a.id === input.agreementId);
  if (!old) return fail("NOT_FOUND");
  const tx = db.transactions.find((t) => t.id === old.transaction_id);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("AGREEMENT_NOT_PARTY");
  if (old.state === "locked") return fail("AGREEMENT_ALREADY_LOCKED");
  if (old.state !== "pending_signatures") return fail("AGREEMENT_SUPERSEDED");

  // A4: revisi menghapus SEMUA tanda tangan versi lama.
  db.agreement_signatures = db.agreement_signatures.filter(
    (s) => s.agreement_id !== old.id,
  );

  const id = newId();
  const version =
    Math.max(
      ...db.agreements.filter((a) => a.transaction_id === tx.id).map((a) => a.version),
    ) + 1;
  db.agreements.push({
    id,
    transaction_id: tx.id,
    version,
    state: "pending_signatures",
    terms: input.terms,
    delivery_method: input.deliveryMethod,
    scheduled_at: input.scheduledAt,
    note: input.note,
    created_by: me,
    locked_at: null,
    superseded_by: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });

  old.state = "superseded";
  old.superseded_by = id;
  old.updated_at = nowIso();

  applyTotals(tx, input.totals);
  tx.current_agreement_id = id;
  setTransactionStatus(
    db,
    tx,
    "agreement_pending",
    me,
    `Kesepakatan direvisi ke versi ${version}`,
  );
  return ok({ agreementId: id, version });
}

function applyTotals(
  tx: Tables<"transactions">,
  totals: {
    quantity: number | null;
    unitPrice: number | null;
    totalAmount: number;
    serviceFee: number;
  },
) {
  tx.quantity = totals.quantity;
  tx.unit_price = totals.unitPrice;
  tx.total_amount = totals.totalAmount;
  tx.service_fee = totals.serviceFee;
  tx.updated_at = nowIso();
}

/** Padanan `sign_agreement()` — BR-01 ditegakkan di sini. */
export function signAgreement(
  db: MockDb,
  me: string,
  agreementId: string,
  ipHash: string | null,
): RpcResult<{ state: Tables<"agreements">["state"]; transactionId: string }> {
  const agreement = db.agreements.find((a) => a.id === agreementId);
  if (!agreement) return fail("NOT_FOUND");
  if (agreement.state === "locked") return fail("AGREEMENT_ALREADY_LOCKED");
  if (agreement.state !== "pending_signatures") return fail("AGREEMENT_SUPERSEDED");

  const tx = db.transactions.find((t) => t.id === agreement.transaction_id);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("AGREEMENT_NOT_PARTY");

  const already = db.agreement_signatures.some(
    (s) => s.agreement_id === agreementId && s.signer_id === me,
  );
  if (already) return fail("AGREEMENT_ALREADY_SIGNED");

  db.agreement_signatures.push({
    agreement_id: agreementId,
    signer_id: me,
    signed_at: nowIso(),
    ip_hash: ipHash,
  });
  postSystemMessage(
    db,
    tx.id,
    `${profileName(db, me)} menyetujui kesepakatan versi ${agreement.version}.`,
  );

  const signatures = db.agreement_signatures.filter(
    (s) => s.agreement_id === agreementId,
  );
  // BR-01: belum dua tanda tangan → berhenti.
  if (signatures.length < 2) return ok({ state: agreement.state, transactionId: tx.id });

  agreement.state = "locked";
  agreement.locked_at = nowIso();
  for (const other of db.agreements) {
    if (
      other.transaction_id === tx.id &&
      other.id !== agreement.id &&
      other.state === "pending_signatures"
    ) {
      other.state = "superseded";
      other.superseded_by = agreement.id;
    }
  }

  // BR-08: kuantitas ditahan sejak terkunci.
  if (tx.type === "sale" && tx.quantity !== null) {
    const listing = db.listings.find((l) => l.id === tx.listing_id);
    if (listing) listing.quantity_reserved += tx.quantity;
  }

  const directions: Tables<"deliveries">["direction"][] =
    tx.type === "barter"
      ? ["supplier_to_buyer", "buyer_to_supplier"]
      : ["supplier_to_buyer"];
  for (const direction of directions) {
    if (
      db.deliveries.some((d) => d.transaction_id === tx.id && d.direction === direction)
    )
      continue;
    db.deliveries.push({
      id: newId(),
      transaction_id: tx.id,
      direction,
      method: agreement.delivery_method,
      status: "awaiting_confirmation",
      origin_point: null,
      destination_point: null,
      distance_m: 2400,
      scheduled_at: agreement.scheduled_at,
      eta_at: null,
      received_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
    const created = db.deliveries.at(-1);
    if (created) fillDeliveryPoints(db, created);
  }

  const needsPayment = tx.type === "sale" || tx.total_amount > 0;
  tx.current_agreement_id = agreement.id;
  setTransactionStatus(db, tx, "agreement_signed", me);
  setTransactionStatus(db, tx, needsPayment ? "awaiting_payment" : "preparing", null);
  tx.escrow_state = needsPayment ? "awaiting_payment" : "none";

  postSystemMessage(
    db,
    tx.id,
    needsPayment
      ? `Kesepakatan versi ${agreement.version} disetujui kedua pihak. Menunggu pembayaran.`
      : `Kesepakatan versi ${agreement.version} disetujui kedua pihak. Barter tanpa uang penyeimbang langsung masuk tahap Diproses.`,
  );

  if (!needsPayment) {
    for (const delivery of db.deliveries.filter((d) => d.transaction_id === tx.id)) {
      delivery.status = "preparing";
      pushDeliveryEvent(
        db,
        delivery.id,
        "preparing",
        null,
        "Dimulai otomatis: barter tanpa uang penyeimbang.",
      );
      runLogisticsPipeline(db, delivery.id);
    }
  }

  return ok({ state: "locked", transactionId: tx.id });
}

/* --- Escrow --------------------------------------------------------------- */

/**
 * Membuat tagihan lalu langsung meniru webhook berhasil.
 *
 * BE: Server Action hanya membuat tagihan Midtrans (`payments` status
 * `pending`) dan mengembalikan token Snap. `hold_escrow()` dipanggil OLEH
 * WEBHOOK (`app/api/webhooks/midtrans`), tidak pernah dari aksi pengguna.
 */
export function createPaymentAndSimulateWebhook(
  db: MockDb,
  me: string,
  transactionId: string,
  method: string,
): RpcResult<{ paymentId: string }> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (tx.status !== "awaiting_payment") return fail("PAYMENT_ALREADY_PAID");

  const payer = payerOf(db, tx);
  if (payer !== me) return fail("FORBIDDEN");

  const paymentId = newId();
  db.payments.push({
    id: paymentId,
    transaction_id: tx.id,
    provider: "midtrans",
    provider_order_id: `TNR-${paymentId.slice(0, 6).toUpperCase()}`,
    provider_transaction_id: `mock-${paymentId.slice(0, 8)}`,
    amount: tx.total_amount,
    status: "paid",
    method,
    paid_at: nowIso(),
    raw_notification: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });

  const held = holdEscrow(db, tx.id, paymentId);
  if (held.error) return fail(held.error);
  return ok({ paymentId });
}

/** Pihak yang wajib membayar: pembeli pada jual-beli, pembayar penyeimbang pada barter. */
export function payerOf(db: MockDb, tx: Tables<"transactions">): string | null {
  if (tx.type === "sale") return tx.buyer_id;
  const offer = db.barter_offers.find((o) => o.transaction_id === tx.id);
  return offer?.balance_payer_id ?? null;
}

/** Padanan `hold_escrow()` — idempoten per pembayaran. */
export function holdEscrow(
  db: MockDb,
  transactionId: string,
  paymentId: string,
): RpcResult<null> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  const payment = db.payments.find((p) => p.id === paymentId);
  if (!tx || !payment) return fail("NOT_FOUND");

  if (db.escrow_ledger.some((e) => e.payment_id === paymentId)) return ok(null);

  db.escrow_ledger.push({
    id: nextSequence(db),
    transaction_id: tx.id,
    kind: tx.type === "barter" ? "balance_hold" : "hold",
    amount: payment.amount,
    actor_id: null,
    reason: `Dana ditahan dari pembayaran ${payment.provider_order_id}`,
    payment_id: paymentId,
    created_at: nowIso(),
  });
  tx.escrow_state = "held";
  setTransactionStatus(db, tx, "paid_in_escrow", null, "Pembayaran diterima");

  // Catatan: `hold_escrow()` di database juga memajukan pengantaran ke
  // `preparing`. Mock mengikuti SPEC.md §9.1/§9.4 — `preparing` adalah
  // tindakan penjual `Mulai Proses`, yang sekaligus memicu Saran Logistik.
  postSystemMessage(
    db,
    tx.id,
    "Pembayaran diterima dan ditahan Tanera. Pengirim dapat mulai memproses pesanan.",
  );
  return ok(null);
}

/** Padanan `escrow_balance()`. */
export function escrowBalance(db: MockDb, transactionId: string) {
  const entries = db.escrow_ledger.filter((e) => e.transaction_id === transactionId);
  const sum = (kinds: string[]) =>
    entries.filter((e) => kinds.includes(e.kind)).reduce((acc, e) => acc + e.amount, 0);
  const totalHeld = sum(["hold", "balance_hold"]);
  const totalReleased = sum(["release", "balance_release"]);
  const totalFee = sum(["fee"]);
  return {
    total_held: totalHeld,
    total_released: totalReleased,
    total_fee: totalFee,
    remaining: totalHeld - totalReleased - totalFee,
  };
}

/** Padanan `release_escrow()` — BR-02: menolak supplier sebagai pemicu. */
function releaseEscrow(
  db: MockDb,
  transactionId: string,
  actorId: string | null,
  reason: string,
): RpcResult<null> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (actorId !== null && actorId === tx.supplier_id)
    return fail("ESCROW_RELEASE_NOT_ALLOWED");
  if (tx.escrow_state !== "held") return fail("ESCROW_NOT_HELD");

  const balance = escrowBalance(db, tx.id);
  const feeAmount = Math.min(tx.service_fee, balance.remaining);
  if (feeAmount > 0) {
    db.escrow_ledger.push({
      id: nextSequence(db),
      transaction_id: tx.id,
      kind: "fee",
      amount: feeAmount,
      actor_id: actorId,
      reason: "Biaya layanan Tanera",
      payment_id: null,
      created_at: nowIso(),
    });
  }
  db.escrow_ledger.push({
    id: nextSequence(db),
    transaction_id: tx.id,
    kind: tx.type === "barter" ? "balance_release" : "release",
    amount: balance.remaining - feeAmount,
    actor_id: actorId,
    reason,
    payment_id: null,
    created_at: nowIso(),
  });
  tx.escrow_state = "released";
  return ok(null);
}

/* --- Pengantaran ---------------------------------------------------------- */

const DELIVERY_ORDER: DeliveryStatus[] = [
  "awaiting_confirmation",
  "preparing",
  "in_transit",
  "arrived",
  "received",
];

/** Lokasi dari perangkat pengantar — presisi, belum di-snap. */
export type ReportedLocation = { lat: number; lng: number; accuracyM: number };

function pushDeliveryEvent(
  db: MockDb,
  deliveryId: string,
  status: DeliveryStatus,
  actorId: string | null,
  note: string | null,
  kind: "status" | "location" = "status",
  location: ReportedLocation | null = null,
) {
  db.delivery_events.push({
    id: nextSequence(db),
    delivery_id: deliveryId,
    status,
    actor_id: actorId,
    note,
    kind,
    approx_point: location ? snappedGeoPoint(location) : null,
    accuracy_m: location ? Math.round(location.accuracyM) : null,
    created_at: nowIso(),
  });
}

/** Pengirim sebuah arah pengantaran. */
export function senderOf(
  tx: Tables<"transactions">,
  delivery: Tables<"deliveries">,
): string {
  return delivery.direction === "supplier_to_buyer" ? tx.supplier_id : tx.buyer_id;
}

/** Padanan `advance_delivery()`. */
export function advanceDelivery(
  db: MockDb,
  me: string,
  deliveryId: string,
  to: DeliveryStatus,
  note: string | null,
  location: ReportedLocation | null = null,
): RpcResult<{ transactionId: string; status: DeliveryStatus }> {
  const delivery = db.deliveries.find((d) => d.id === deliveryId);
  if (!delivery) return fail("NOT_FOUND");
  const tx = db.transactions.find((t) => t.id === delivery.transaction_id);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("FORBIDDEN");
  if (to === "received") return fail("DELIVERY_WRONG_ACTOR");
  if (me !== senderOf(tx, delivery)) return fail("DELIVERY_WRONG_ACTOR");

  // Dana belum ditahan → pengantaran belum boleh dimulai.
  if (tx.status === "awaiting_payment" || tx.status === "agreement_pending") {
    return fail("TRANSACTION_INVALID_TRANSITION");
  }

  const current = DELIVERY_ORDER.indexOf(delivery.status);
  const target = DELIVERY_ORDER.indexOf(to);
  if (target <= current) return fail("DELIVERY_WRONG_STAGE");
  const skipsTransit = delivery.method === "buyer_pickup" && to === "arrived";
  if (target > current + 1 && !skipsTransit) return fail("DELIVERY_WRONG_STAGE");

  delivery.status = to;
  delivery.updated_at = nowIso();
  if (to === "in_transit") {
    delivery.eta_at = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  }
  pushDeliveryEvent(db, delivery.id, to, me, note, "status", location);

  // Status transaksi mengikuti arah yang PALING BELAKANG.
  const slowest = Math.min(
    ...db.deliveries
      .filter((d) => d.transaction_id === tx.id)
      .map((d) => DELIVERY_ORDER.indexOf(d.status)),
  );
  const mapped = (
    ["preparing", "preparing", "in_transit", "arrived", "received"] as const
  )[slowest];
  if (mapped && tx.status !== mapped) {
    // `preparing → arrived` sah untuk ambil sendiri; transisi lain berurutan.
    setTransactionStatus(db, tx, mapped, me);
  }

  if (to === "preparing") runLogisticsPipeline(db, delivery.id);

  const label = {
    preparing: "Diproses",
    in_transit: "Dalam Perjalanan",
    arrived: delivery.method === "buyer_pickup" ? "Tiba — barang siap diambil" : "Tiba",
  }[to as "preparing" | "in_transit" | "arrived"];
  postSystemMessage(
    db,
    tx.id,
    `Status pengantaran: ${label}.${note ? ` Catatan: ${note}` : ""}`,
  );

  return ok({ transactionId: tx.id, status: to });
}

/** Padanan `record_delivery_location()` — laporan lokasi tanpa mengubah tahap. */
export function recordDeliveryLocation(
  db: MockDb,
  me: string,
  deliveryId: string,
  location: ReportedLocation,
  note: string | null,
): RpcResult<{ transactionId: string }> {
  const delivery = db.deliveries.find((d) => d.id === deliveryId);
  if (!delivery) return fail("NOT_FOUND");
  const tx = db.transactions.find((t) => t.id === delivery.transaction_id);
  if (!tx) return fail("NOT_FOUND");
  if (me !== senderOf(tx, delivery)) return fail("DELIVERY_WRONG_ACTOR");
  if (
    !["preparing", "in_transit", "arrived"].includes(delivery.status) ||
    tx.status === "cancelled" ||
    tx.status === "completed"
  ) {
    return fail("DELIVERY_WRONG_STAGE");
  }

  // Tanpa notifikasi dan tanpa pesan sistem: penerima melihatnya di peta.
  pushDeliveryEvent(db, delivery.id, delivery.status, me, note, "location", location);
  return ok({ transactionId: tx.id });
}

/** Padanan `confirm_receipt()` — satu-satunya jalur pengguna yang melepas dana. */
export function confirmReceipt(
  db: MockDb,
  me: string,
  transactionId: string,
): RpcResult<{ status: Tables<"transactions">["status"] }> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("FORBIDDEN");

  const direction = me === tx.buyer_id ? "supplier_to_buyer" : "buyer_to_supplier";
  const delivery = db.deliveries.find(
    (d) => d.transaction_id === tx.id && d.direction === direction,
  );
  if (!delivery) return fail("DELIVERY_WRONG_ACTOR");
  if (delivery.status === "received") return fail("RECEIPT_ALREADY_CONFIRMED");
  if (delivery.status !== "arrived") return fail("DELIVERY_WRONG_STAGE");

  delivery.status = "received";
  delivery.received_at = nowIso();
  pushDeliveryEvent(db, delivery.id, "received", me, "Penerimaan dikonfirmasi penerima");

  const allReceived = db.deliveries
    .filter((d) => d.transaction_id === tx.id)
    .every((d) => d.status === "received");

  if (!allReceived) {
    postSystemMessage(
      db,
      tx.id,
      `${profileName(db, me)} mengonfirmasi penerimaan. Menunggu konfirmasi arah sebaliknya.`,
    );
    return ok({ status: tx.status });
  }

  // BR-08: stok berkurang di sini.
  if (tx.type === "sale" && tx.quantity !== null) {
    const listing = db.listings.find((l) => l.id === tx.listing_id);
    if (listing) {
      listing.quantity_reserved = Math.max(0, listing.quantity_reserved - tx.quantity);
      listing.quantity_available = Math.max(0, listing.quantity_available - tx.quantity);
    }
  }

  setTransactionStatus(db, tx, "received", me);
  if (tx.escrow_state === "held") {
    releaseEscrow(db, tx.id, null, "Semua pihak mengonfirmasi penerimaan barang");
  }
  setTransactionStatus(db, tx, "completed", null);
  postSystemMessage(
    db,
    tx.id,
    tx.type === "sale"
      ? "Penerimaan dikonfirmasi. Dana diteruskan ke penjual dan transaksi selesai."
      : "Kedua pihak sudah menerima barang. Barter selesai.",
  );
  return ok({ status: "completed" });
}

/** Padanan `cancel_transaction()`. */
export function cancelTransaction(
  db: MockDb,
  me: string,
  transactionId: string,
  reason: string,
): RpcResult<{ penalized: boolean }> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("FORBIDDEN");
  if (tx.escrow_state === "held") return fail("ESCROW_CANCEL_NOT_ALLOWED");

  const wasLocked = db.agreements.some(
    (a) => a.transaction_id === tx.id && a.state === "locked",
  );
  if (!setTransactionStatus(db, tx, "cancelled", me, reason)) {
    return fail("TRANSACTION_CANCEL_NOT_ALLOWED");
  }
  if (wasLocked && tx.type === "sale" && tx.quantity !== null) {
    const listing = db.listings.find((l) => l.id === tx.listing_id);
    if (listing)
      listing.quantity_reserved = Math.max(0, listing.quantity_reserved - tx.quantity);
  }
  tx.cancelled_by = me;
  tx.cancel_reason = reason;
  postSystemMessage(
    db,
    tx.id,
    `${profileName(db, me)} membatalkan transaksi. Alasan: ${reason}`,
  );
  return ok({ penalized: wasLocked });
}

/** Padanan `get_counterparty_address()` — hanya setelah kesepakatan terkunci. */
export function getCounterpartyAddress(
  db: MockDb,
  me: string,
  transactionId: string,
): RpcResult<{ full_name: string; phone: string; address_detail: string } | null> {
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx) return fail("NOT_FOUND");
  if (me !== tx.supplier_id && me !== tx.buyer_id) return fail("FORBIDDEN");

  const locked = db.agreements.some(
    (a) => a.transaction_id === tx.id && a.state === "locked",
  );
  if (!locked || tx.status === "cancelled") return ok(null);

  const otherId = me === tx.supplier_id ? tx.buyer_id : tx.supplier_id;
  const other = db.profiles.find((p) => p.id === otherId);
  const location = db.private_locations.find((l) => l.user_id === otherId);
  if (!other || !location) return ok(null);
  return ok({
    full_name: other.full_name ?? "",
    phone: other.phone ?? "",
    address_detail: location.address_detail,
  });
}

/* --- Saran Logistik (latar) ----------------------------------------------- */

/**
 * Tiruan pipeline §9.4: cuaca dua titik → AI → simpan.
 *
 * BE: dijalankan di latar setelah `advance_delivery(..., 'preparing')`,
 * memanggil `getForecast` (BMKG → Open-Meteo → null) dan `callAi` dengan
 * `logisticsAdviceSchema`. Kegagalan TIDAK menggagalkan perubahan status.
 *
 * Mock memilih cuaca secara deterministik dari id pengantaran, dan sesekali
 * mensimulasikan cuaca tidak tersedia agar keadaan LOG-06 ikut teruji.
 */
export function runLogisticsPipeline(db: MockDb, deliveryId: string) {
  const delivery = db.deliveries.find((d) => d.id === deliveryId);
  if (!delivery) return;
  if (db.logistics_advices.some((a) => a.delivery_id === deliveryId)) return;

  const seed = [...deliveryId].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 3;
  const pickup = delivery.method === "buyer_pickup";

  if (seed === 2) {
    db.logistics_advices.push({
      id: newId(),
      delivery_id: deliveryId,
      severity: "none",
      summary:
        "Data cuaca terkini belum dapat diambil. Saran berikut berlaku umum untuk hasil panen segar.",
      tips: [
        {
          action: pickup
            ? "Sepakati jam pengambilan di pagi atau sore hari lewat obrolan."
            : "Kemas barang dalam wadah berventilasi dan hindari menumpuk terlalu tinggi.",
          reason: "Hasil panen segar mudah memar dan layu bila kepanasan.",
        },
      ],
      weather_snapshot_id: null,
      model: "mock",
      shown_at: null,
      created_at: nowIso(),
    });
    return;
  }

  const rainy = seed === 0;
  const snapshotId = newId();
  db.weather_snapshots.push({
    id: snapshotId,
    delivery_id: deliveryId,
    grid_cell: `grid-${deliveryId.slice(0, 4)}`,
    provider: "bmkg",
    forecast: forecastJson(
      rainy
        ? {
            condition: "Hujan sedang",
            rainProbability: 0.78,
            temperatureC: 23,
            humidity: 90,
            windKph: 14,
          }
        : {
            condition: "Cerah berawan",
            rainProbability: 0.15,
            temperatureC: 30,
            humidity: 64,
            windKph: 8,
          },
      rainy
        ? {
            condition: "Hujan ringan",
            rainProbability: 0.62,
            temperatureC: 24,
            humidity: 86,
            windKph: 11,
          }
        : {
            condition: "Cerah",
            rainProbability: 0.1,
            temperatureC: 31,
            humidity: 60,
            windKph: 6,
          },
    ),
    valid_from: nowIso(),
    valid_to: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    fetched_at: nowIso(),
  });

  db.logistics_advices.push({
    id: newId(),
    delivery_id: deliveryId,
    severity: rainy ? "high" : "caution",
    summary: rainy
      ? "Peluang hujan sedang di titik asal hampir 80 persen pada jendela pengantaran. Barang perlu dilindungi dari air."
      : "Cuaca cerah dan cukup panas di kedua titik. Hasil panen berdaun berisiko layu bila terlalu lama di jalan.",
    tips: rainy
      ? [
          {
            action:
              "Bungkus barang dengan dua lapis plastik dan beri lubang udara kecil di lapisan dalam.",
            reason:
              "Air hujan membuat sayur cepat busuk, tetapi barang tetap perlu bernapas.",
          },
          {
            action: pickup
              ? "Sarankan pengambilan setelah hujan reda, sekitar sore hari."
              : "Majukan pengantaran ke pagi hari sebelum hujan diperkirakan turun.",
            reason: "Prakiraan hujan menguat mulai siang.",
          },
          {
            action: "Siapkan jas hujan atau terpal kecil untuk menutup muatan.",
            reason: "Melindungi kemasan bila hujan turun di perjalanan.",
          },
        ]
      : [
          {
            action: "Kirim sebelum jam 10 pagi atau setelah jam 4 sore.",
            reason: "Suhu siang sekitar 31 derajat mempercepat layu.",
          },
          {
            action: "Bungkus pangkal sayur dengan kertas koran yang dibasahi.",
            reason: "Kelembapan di pangkal menjaga daun tetap segar.",
          },
        ],
    weather_snapshot_id: snapshotId,
    model: "mock",
    shown_at: null,
    created_at: nowIso(),
  });
}
