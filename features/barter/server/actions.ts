"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { serverEnv } from "@/lib/config/env";
import { newId, nextSequence, nowIso } from "@/lib/mock/db";
import { insertMessage } from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { formatRupiah, serviceFee } from "@/lib/money";
import { err, ok, type ActionResult } from "@/lib/result";

import { barterSelectionSchema, submitBarterOfferSchema } from "../schema";
import type { ArbiterResult } from "../types";
import { assess, mockArbiterAi, resolveSelection } from "./arbiter";

/**
 * Server Action barter — MKT-09 sampai MKT-12.
 */

/**
 * Penilaian panel arbiter, dipanggil komposer setiap pilihan berubah
 * (debounce 400 ms di klien). Hanya membaca — tidak menyimpan apa pun.
 *
 * BE: urutan endpoint AI wajib autentikasi → rate limit → validasi masukan →
 * panggil → validasi keluaran → catat `ai_usage_logs` (CLAUDE.md §AI).
 * Rate limit yang gagal MENOLAK permintaan; AI yang gagal hanya membuat
 * `ai: null`.
 */
export async function assessBarterOffer(
  input: unknown,
): Promise<ActionResult<ArbiterResult>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = barterSelectionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const resolved = resolveSelection(db, user.id, parsed.data); // 3
  if (!resolved.ok) return err(resolved.code);

  const assessment = assess(resolved.data, null);
  return ok({
    assessment,
    ai: mockArbiterAi(db, resolved.data, parsed.data, assessment),
  });
}

/**
 * Mengirim penawaran: membuat transaksi barter `negotiating`, baris
 * `barter_offers` + `barter_offer_items` (dengan kolom `*_snapshot`), dan
 * membuka ruang negosiasi.
 */
export async function submitBarterOffer(
  input: unknown,
): Promise<ActionResult<{ threadId: string; transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = submitBarterOfferSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const data = parsed.data;

  const db = dbFor(user);
  const resolved = resolveSelection(db, user.id, data); // 3 — BR-03, BR-04
  if (!resolved.ok) return err(resolved.code);
  const { listing } = resolved.data;

  const assessment = assess(resolved.data, data.balance);
  // BR-05: tidak seimbang tetap boleh, tetapi peringatannya wajib sudah tampil.
  if (assessment.verdict === "unbalanced" && !data.warningAcknowledged) {
    return err("VALIDATION_FAILED", {
      warningAcknowledged: ["Konfirmasi peringatan tidak seimbang terlebih dahulu"],
    });
  }

  const openThread = db.chat_threads.find(
    (t) => t.listing_id === listing.id && t.buyer_id === user.id,
  );
  const openTx = openThread?.transaction_id
    ? db.transactions.find((t) => t.id === openThread.transaction_id)
    : undefined;
  if (
    openThread &&
    openTx &&
    openTx.status !== "completed" &&
    openTx.status !== "cancelled"
  ) {
    // Satu ruang = satu transaksi berjalan. Arahkan ke negosiasi yang ada.
    return ok({ threadId: openThread.id, transactionId: openTx.id });
  }

  // 4 — BE: satu fungsi Postgres `submit_barter_offer()` agar transaksi,
  //     penawaran, item, ruang obrolan, dan pesan sistem tercatat atomik
  //     (SPEC.md §6.6). Trigger `barter_offer_items_check_stock` menjaga BR-04.
  const ai = mockArbiterAi(db, resolved.data, data, assess(resolved.data, null));
  const transactionId = newId();
  const balanceAmount = data.balance?.amount ?? 0;
  db.transactions.push({
    id: transactionId,
    type: "barter",
    status: "negotiating",
    listing_id: listing.id,
    supplier_id: listing.supplier_id,
    buyer_id: user.id,
    quantity: data.requestedQuantity,
    unit_price: null,
    total_amount: balanceAmount,
    service_fee:
      balanceAmount > 0
        ? serviceFee(balanceAmount, serverEnv.PLATFORM_SERVICE_FEE_PERCENT)
        : 0,
    escrow_state: "none",
    current_agreement_id: null,
    cancelled_by: null,
    cancel_reason: null,
    completed_at: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  db.transaction_events.push({
    id: nextSequence(db),
    transaction_id: transactionId,
    from_status: null,
    to_status: "negotiating",
    actor_id: user.id,
    note: "Penawaran barter dikirim",
    created_at: nowIso(),
  });

  const offerId = newId();
  db.barter_offers.push({
    id: offerId,
    transaction_id: transactionId,
    requested_quantity: data.requestedQuantity,
    requested_value_total: assessment.requestedTotal,
    offered_value_total: assessment.offeredTotal,
    gap_amount: assessment.gapAmount,
    gap_percent: assessment.gapPercent,
    verdict: assessment.verdict,
    recommendation_kind: ai.recommendation.kind,
    recommendation: ai,
    balance_payment_amount: balanceAmount,
    balance_payer_id: data.balance
      ? data.balance.payer === "buyer"
        ? user.id
        : listing.supplier_id
      : null,
    warning_acknowledged: data.warningAcknowledged,
    arbiter_model: "mock",
    arbiter_raw: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  for (const line of resolved.data.lines) {
    db.barter_offer_items.push({
      id: newId(),
      offer_id: offerId,
      inventory_item_id: line.inventory.id,
      item_name_snapshot: line.inventory.name,
      unit_snapshot: line.inventory.unit,
      quantity: line.quantity,
      reference_value_per_unit_snapshot: line.inventory.reference_value_per_unit,
      created_at: nowIso(),
    });
  }

  let threadId = openThread?.id;
  if (openThread) {
    openThread.transaction_id = transactionId;
  } else {
    threadId = newId();
    db.chat_threads.push({
      id: threadId,
      listing_id: listing.id,
      supplier_id: listing.supplier_id,
      buyer_id: user.id,
      transaction_id: transactionId,
      last_message_at: null,
      supplier_last_read_at: null,
      buyer_last_read_at: nowIso(),
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }
  if (!threadId) return err("UNKNOWN");

  const offered = resolved.data.lines
    .map((line) => `${line.quantity} ${line.inventory.unit} ${line.inventory.name}`)
    .join(", ");
  insertMessage(db, {
    threadId,
    senderId: null,
    kind: "system",
    body: `${user.fullName ?? "Penawar"} mengajukan barter: ${offered} untuk ${data.requestedQuantity} ${listing.unit} ${listing.title}.${
      balanceAmount > 0
        ? ` Ditambah uang penyeimbang ${formatRupiah(balanceAmount)}.`
        : ""
    }`,
  });
  if (data.message.length > 0) {
    insertMessage(db, { threadId, senderId: user.id, kind: "text", body: data.message });
  }

  revalidatePath("/obrolan"); // 5
  revalidatePath("/transaksi");
  return ok({ threadId, transactionId });
}
