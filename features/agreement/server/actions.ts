"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { assessBarter, lineValue } from "@/lib/barter";
import { serverEnv } from "@/lib/config/env";
import type { MockDb } from "@/lib/mock/db";
import {
  createAgreement,
  insertMessage,
  postSystemMessage,
  reviseAgreement,
  signAgreement as mockSign,
} from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { serviceFee } from "@/lib/money";
import { err, ok, type ActionResult } from "@/lib/result";
import type { Json, Tables } from "@/types/database";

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
  db: MockDb,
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
    const stock = db.inventory_items.find((i) => i.id === item.inventory_item_id);
    if (stock && chosen.quantity > stock.quantity) return err("INVENTORY_INSUFFICIENT");
    buyerSide.push({
      name: item.item_name_snapshot,
      quantity: chosen.quantity,
      unit: item.unit_snapshot,
      value: lineValue({
        quantity: chosen.quantity,
        valuePerUnit: item.reference_value_per_unit_snapshot,
      }),
    });
  }
  if (buyerSide.length === 0) return err("BARTER_EMPTY_OFFER");

  const supplierValuePerUnit =
    listing.barter_reference_value ?? listing.price_per_unit ?? 0;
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
  if (offer && barter.warningAcknowledged) offer.warning_acknowledged = true;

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

  const db = dbFor(user);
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

  const built = buildTerms(db, tx, data);
  if (!built.ok) return built;

  const payload = {
    terms: built.data.terms,
    deliveryMethod: data.deliveryMethod,
    scheduledAt: toScheduledIso(data.scheduledDate, data.scheduledTime),
    note: data.note.length > 0 ? data.note : null,
    totals: built.data.totals,
  };

  // 4 — BE: tanpa versi dasar → insert `agreements`;
  //     dengan versi dasar → supabase.rpc("revise_agreement", { p_agreement_id, p_terms,
  //       p_delivery_method, p_scheduled_at, p_note }).
  //     Pesan kartu kesepakatan di obrolan: insert `chat_messages` kind = 'agreement'.
  const result = base
    ? reviseAgreement(db, user.id, { agreementId: base.id, ...payload })
    : createAgreement(db, user.id, { transactionId: tx.id, ...payload });
  if (result.error) return err(result.error);

  const thread = db.chat_threads.find((t) => t.transaction_id === tx.id);
  if (thread) {
    if (base) {
      postSystemMessage(
        db,
        tx.id,
        `${user.fullName ?? "Mitra"} mengubah kesepakatan menjadi versi ${result.data.version}. Persetujuan versi sebelumnya dibatalkan.`,
      );
    }
    insertMessage(db, {
      threadId: thread.id,
      senderId: user.id,
      kind: "agreement",
      agreementId: result.data.agreementId,
    });
  }

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  if (thread) revalidatePath(`/obrolan/${thread.id}`);
  return ok({ transactionId: tx.id, version: result.data.version });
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

  const db = dbFor(user);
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

  // 4 — BE: supabase.rpc("sign_agreement", { p_agreement_id, p_ip_hash })
  const result = mockSign(db, user.id, agreement.id, ipHash);
  if (result.error) return err(result.error);

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  const thread = db.chat_threads.find((t) => t.transaction_id === tx.id);
  if (thread) revalidatePath(`/obrolan/${thread.id}`);
  return ok({ locked: result.data.state === "locked", transactionId: tx.id });
}
