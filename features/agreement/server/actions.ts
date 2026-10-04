"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { callCronRoute } from "@/lib/cron";
import { assessBarter, lineValue } from "@/lib/barter";
import { serverEnv } from "@/lib/config/env";
import { serviceFee } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { nullableArg } from "@/lib/supabase/rpcArgs";
import { loadTradeData, type TradeData } from "@/lib/trade/data";
import { rpcErrorCode } from "@/lib/trade/helpers";
import { err, ok, type ActionResult } from "@/lib/result";
import type { Json, Tables } from "@/types/database";

import { offerValuePerUnit } from "./queries";

import {
  agreementFormSchema,
  signAgreementSchema,
  type AgreementFormInput,
  type BarterTerms,
  type SaleTerms,
} from "../schema";
import { toScheduledIso } from "../utils";
import { canCreateAgreement, canReviseAgreement, canSignAgreement } from "./permissions";

/**
 * Server Action kesepakatan — DEAL-03, DEAL-04, DEAL-05.
 *
 * `terms` SELALU disusun di server dari data transaksi: nama barang, nilai
 * acuan, total, dan biaya layanan dihitung ulang di sini. Dari klien hanya
 * diambil pilihan pengguna (jumlah, harga yang dinegosiasikan, jadwal).
 */

type BuiltTerms = {
  terms: Json;
  totals: {
    quantity: number | null;
    unitPrice: number | null;
    totalAmount: number;
    serviceFee: number;
  };
};

function buildTerms(
  db: TradeData,
  stock: Map<string, number>,
  tx: Tables<"transactions">,
  input: AgreementFormInput,
): ActionResult<BuiltTerms> {
  const listing = db.listings.find((l) => l.id === tx.listing_id);
  if (!listing) return err("LISTING_NOT_ACTIVE");
  const free = listing.quantity_available - listing.quantity_reserved;
  const percent = serverEnv.PLATFORM_SERVICE_FEE_PERCENT;

  if (tx.type === "sale") {
    if (!input.sale)
      return err("VALIDATION_FAILED", { "sale.quantity": ["Isi jumlah dan harga"] });
    const { quantity, unitPrice } = input.sale;
    if (quantity > free) {
      return err("LISTING_INSUFFICIENT_QUANTITY", {
        "sale.quantity": [`Maksimum ${free} ${listing.unit} yang tersedia`],
      });
    }
    const totalAmount = Math.round(quantity * unitPrice);
    const terms: SaleTerms = {
      itemName: listing.title,
      quantity,
      unit: listing.unit,
      unitPrice,
      totalAmount,
      serviceFee: serviceFee(totalAmount, percent),
    };
    return ok({
      terms,
      totals: { quantity, unitPrice, totalAmount, serviceFee: terms.serviceFee },
    });
  }

  if (!input.barter) return err("VALIDATION_FAILED");
  const barter = input.barter;
  if (barter.supplierQuantity > free) {
    return err("LISTING_INSUFFICIENT_QUANTITY", {
      "barter.supplierQuantity": [`Maksimum ${free} ${listing.unit} yang tersedia`],
    });
  }

  const offer = db.barter_offers.find((o) => o.transaction_id === tx.id);
  const items = db.barter_offer_items.filter((i) => i.offer_id === offer?.id);
  const buyerSide = [];
  for (const chosen of barter.buyerItems) {
    if (chosen.quantity <= 0) continue;
    const item = items.find((i) => i.id === chosen.key);
    if (!item) return err("VALIDATION_FAILED");
    // BR-04 — BE: ditegakkan trigger `barter_offer_items_check_stock`.
    // BR-04 — stok penawar; juga ditegakkan trigger `barter_offer_items_check_stock`.
    const available = item.inventory_item_id
      ? stock.get(item.inventory_item_id)
      : undefined;
    if (available !== undefined && chosen.quantity > available)
      return err("INVENTORY_INSUFFICIENT");
    buyerSide.push({
      name: item.item_name_snapshot,
      quantity: chosen.quantity,
      unit: item.unit_snapshot,
      value: lineValue({
        quantity: chosen.quantity,
        valuePerUnit: item.reference_value_per_unit_snapshot,
      }),
      ...(item.inventory_item_id ? { inventoryItemId: item.inventory_item_id } : {}),
    });
  }
  if (buyerSide.length === 0) return err("BARTER_EMPTY_OFFER");

  const supplierValuePerUnit = offerValuePerUnit(offer);
  const supplierSide = [
    {
      name: listing.title,
      quantity: barter.supplierQuantity,
      unit: listing.unit,
      value: lineValue({
        quantity: barter.supplierQuantity,
        valuePerUnit: supplierValuePerUnit,
      }),
    },
  ];

  const balance =
    barter.balanceAmount > 0
      ? { amount: barter.balanceAmount, payer: barter.balancePayer }
      : null;
  const assessment = assessBarter(
    buyerSide.reduce((sum, item) => sum + item.value, 0),
    supplierSide.reduce((sum, item) => sum + item.value, 0),
    balance,
  );
  // BR-05: putusan bukan penghalang, tetapi peringatannya wajib dikonfirmasi sekali.
  if (assessment.verdict === "unbalanced" && !barter.warningAcknowledged) {
    return err("VALIDATION_FAILED", {
      "barter.warningAcknowledged": [
        "Konfirmasi bahwa Anda memahami pertukaran ini tidak seimbang",
      ],
    });
  }

  const terms: BarterTerms = {
    supplierSide,
    buyerSide,
    balancePayment: balance
      ? {
          amount: balance.amount,
          payerId: balance.payer === "buyer" ? tx.buyer_id : tx.supplier_id,
        }
      : null,
  };
  return ok({
    terms,
    totals: {
      quantity: barter.supplierQuantity,
      unitPrice: null,
      totalAmount: balance?.amount ?? 0,
      serviceFee: balance ? serviceFee(balance.amount, percent) : 0,
    },
  });
}

/** Membuat kesepakatan pertama, atau merevisi versi yang berlaku. */
export async function saveAgreement(
  input: unknown,
): Promise<ActionResult<{ transactionId: string; version: number }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = agreementFormSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const data = parsed.data;

  const { db } = await loadTradeData({ transactionIds: [data.transactionId] });
  const tx = db.transactions.find((t) => t.id === data.transactionId);
  if (!tx) return err("NOT_FOUND");

  const base = data.baseAgreementId
    ? db.agreements.find((a) => a.id === data.baseAgreementId)
    : undefined;
  if (data.baseAgreementId && !base) return err("NOT_FOUND");

  const denied = base
    ? canReviseAgreement(user.id, tx, base)
    : canCreateAgreement(user.id, tx); // 3
  if (denied) return err(denied);

  const supabase = await createClient();
  const stock = new Map<string, number>();
  if (tx.type === "barter" && tx.buyer_id === user.id) {
    const ids = db.barter_offer_items
      .map((i) => i.inventory_item_id)
      .filter((id): id is string => Boolean(id));
    if (ids.length > 0) {
      const { data: rows } = await supabase
        .from("inventory_items")
        .select("id, quantity")
        .in("id", ids)
        .eq("owner_id", user.id);
      for (const row of rows ?? []) stock.set(row.id, row.quantity);
    }
  }

  const built = buildTerms(db, stock, tx, data);
  if (!built.ok) return built;
  const totals = built.data.totals;
  const terms = built.data.terms as { balancePayment?: { payerId: string } | null };

  // 4 — satu fungsi untuk versi pertama dan revisi: total transaksi ikut
  //     diperbarui, tanda tangan versi lama dihapus, kartu kesepakatan masuk
  //     obrolan, dan mitra diberi tahu — atomik.
  const { data: rows, error } = await supabase.rpc("propose_agreement", {
    p_transaction_id: tx.id,
    p_terms: built.data.terms,
    p_delivery_method: data.deliveryMethod,
    p_scheduled_at: nullableArg(toScheduledIso(data.scheduledDate, data.scheduledTime)),
    p_note: data.note,
    p_quantity: nullableArg(totals.quantity),
    p_unit_price: nullableArg(totals.unitPrice),
    p_total_amount: totals.totalAmount,
    p_service_fee: totals.serviceFee,
    p_balance_payer_id: terms.balancePayment?.payerId,
  });
  const result = (rows as { agreement_id: string; version: number }[] | null)?.[0];
  if (error || !result) {
    return err(
      rpcErrorCode("agreement.save", error, {
        "23001": "AGREEMENT_ALREADY_LOCKED",
        "23514": "LISTING_INSUFFICIENT_QUANTITY",
      }),
    );
  }

  const thread = db.chat_threads.find((t) => t.transaction_id === tx.id);
  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  if (thread) revalidatePath(`/obrolan/${thread.id}`);
  return ok({ transactionId: tx.id, version: result.version });
}

/**
 * ACC — DEAL-04. Hash IP dicatat sebagai jejak audit (DEAL-06); IP mentahnya
 * tidak pernah disimpan.
 */
export async function signAgreement(
  input: unknown,
): Promise<ActionResult<{ locked: boolean; transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = signAgreementSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data: agreementRow } = await supabase
    .from("agreements")
    .select("transaction_id")
    .eq("id", parsed.data.agreementId)
    .maybeSingle();
  if (!agreementRow) return err("NOT_FOUND");
  const { db } = await loadTradeData({ transactionIds: [agreementRow.transaction_id] });
  const agreement = db.agreements.find((a) => a.id === parsed.data.agreementId);
  if (!agreement) return err("NOT_FOUND");
  const tx = db.transactions.find((t) => t.id === agreement.transaction_id);
  if (!tx) return err("NOT_FOUND");
  const alreadySigned = db.agreement_signatures.some(
    (s) => s.agreement_id === agreement.id && s.signer_id === user.id,
  );
  const denied = canSignAgreement(user.id, tx, agreement, alreadySigned); // 3
  if (denied) return err(denied);

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = createHash("sha256")
    .update(`${ip}:${agreement.id}`)
    .digest("hex")
    .slice(0, 32);

  // 4 — BR-01 ditegakkan `sign_agreement`: terkunci hanya dengan dua tanda tangan.
  const { data: state, error } = await supabase.rpc("sign_agreement", {
    p_agreement_id: agreement.id,
    p_ip_hash: ipHash,
  });
  if (error) {
    return err(
      rpcErrorCode("agreement.sign", error, {
        "23505": "AGREEMENT_ALREADY_SIGNED",
        "23001": "AGREEMENT_SUPERSEDED",
      }),
    );
  }

  // Barter tanpa penyeimbang langsung masuk `Diproses` saat terkunci — tanpa
  // `Mulai Proses` yang biasanya memicu Saran Logistik AI. Picu di sini agar
  // tidak menunggu cron harian.
  if (state === "locked") {
    const { data: deliveries } = await supabase
      .from("deliveries")
      .select("id")
      .eq("transaction_id", tx.id)
      .eq("status", "preparing");
    for (const delivery of deliveries ?? []) {
      after(() => callCronRoute(`/api/cron/logistics-advice?deliveryId=${delivery.id}`));
    }
  }

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  const thread = db.chat_threads.find((t) => t.transaction_id === tx.id);
  if (thread) revalidatePath(`/obrolan/${thread.id}`);
  return ok({ locked: state === "locked", transactionId: tx.id });
}
