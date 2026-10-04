import "server-only";

import { notFound } from "next/navigation";

import { serverEnv } from "@/lib/config/env";
import { createClient } from "@/lib/supabase/server";
import { loadTradeData, type TradeData } from "@/lib/trade/data";
import type { Tables } from "@/types/database";

import type {
  AgreementComposerData,
  AgreementDocument,
  AgreementOverview,
  AgreementVersion,
} from "../types";
import { describeChanges, fromScheduledIso } from "../utils";
import { parseTerms, toParty, toSignatures } from "./mappers";

/**
 * Kueri fitur kesepakatan.
 *
 * Sumber data: Supabase lewat `loadTradeData`. RLS `agreements` membatasi ke
 * pihak transaksi; pemeriksaan pihak di bawah tetap dipertahankan.
 */

type Loaded = {
  db: TradeData;
  viewerId: string;
  tx: Tables<"transactions">;
};

async function loadTransaction(transactionId: string): Promise<Loaded> {
  const { user, db } = await loadTradeData({ transactionIds: [transactionId] });
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) notFound();
  return { db, viewerId: user.id, tx };
}

function buildDocument({ db, viewerId, tx }: Loaded): AgreementDocument {
  const listing = db.listings.find((l) => l.id === tx.listing_id);
  const supplier = toParty(
    db.profiles.find((p) => p.id === tx.supplier_id),
    "supplier",
    viewerId,
  );
  const buyer = toParty(
    db.profiles.find((p) => p.id === tx.buyer_id),
    "buyer",
    viewerId,
  );
  const partyNames = {
    supplierId: tx.supplier_id,
    buyerId: tx.buyer_id,
    supplierName: supplier.fullName,
    buyerName: buyer.fullName,
  };

  const rows = db.agreements
    .filter((a) => a.transaction_id === tx.id)
    .sort((a, b) => a.version - b.version);

  const versions: AgreementVersion[] = [];
  for (const row of rows) {
    const terms = parseTerms(row, tx.type, partyNames);
    const previous = versions[versions.length - 1];
    const version: AgreementVersion = {
      id: row.id,
      version: row.version,
      state: row.state,
      terms,
      deliveryMethod: row.delivery_method,
      scheduledAt: row.scheduled_at,
      note: row.note,
      createdAt: row.created_at,
      createdByName:
        db.profiles.find((p) => p.id === row.created_by)?.full_name ?? "Warga Tanera",
      createdByViewer: row.created_by === viewerId,
      lockedAt: row.locked_at,
      supersededByVersion: rows.find((r) => r.id === row.superseded_by)?.version ?? null,
      signatures: toSignatures(row.id, db.agreement_signatures, supplier, buyer),
      changes: [],
    };
    if (previous) version.changes = describeChanges(previous, version);
    versions.push(version);
  }

  const current = rows.find((r) => r.id === tx.current_agreement_id) ?? null;
  const viewerSigned = current
    ? db.agreement_signatures.some(
        (s) => s.agreement_id === current.id && s.signer_id === viewerId,
      )
    : false;

  const offer = db.barter_offers.find((o) => o.transaction_id === tx.id);

  return {
    transactionId: tx.id,
    transactionStatus: tx.status,
    type: tx.type,
    listingTitle: listing?.title ?? "Listing",
    viewerRole: tx.supplier_id === viewerId ? "supplier" : "buyer",
    supplier,
    buyer,
    versions,
    currentVersion: current?.version ?? null,
    barterAssessment: offer
      ? {
          offeredTotal: offer.offered_value_total,
          requestedTotal: offer.requested_value_total,
          gapAmount: offer.gap_amount,
          gapPercent: offer.gap_percent,
          verdict: offer.verdict,
          warningAcknowledged: offer.warning_acknowledged,
        }
      : null,
    viewerCanSign:
      current?.state === "pending_signatures" &&
      tx.status === "agreement_pending" &&
      !viewerSigned,
    viewerCanRevise:
      tx.status === "negotiating" ||
      (tx.status === "agreement_pending" && current?.state === "pending_signatures"),
  };
}

export async function getAgreementDocument(
  transactionId: string,
): Promise<AgreementDocument> {
  return buildDocument(await loadTransaction(transactionId));
}

export async function getAgreementOverview(
  transactionId: string,
): Promise<AgreementOverview> {
  const document = buildDocument(await loadTransaction(transactionId));
  return {
    transactionId: document.transactionId,
    type: document.type,
    current: document.versions.find((v) => v.version === document.currentVersion) ?? null,
    versionCount: document.versions.length,
    viewerCanSign: document.viewerCanSign,
  };
}

/**
 * Data komposer `Buat Kesepakatan` / `Ubah Detail`. `null` bila transaksi
 * sudah melewati tahap kesepakatan — tombolnya tidak ditampilkan.
 */
export async function getAgreementComposer(
  transactionId: string,
): Promise<AgreementComposerData | null> {
  const { db, viewerId, tx } = await loadTransaction(transactionId);
  if (tx.status !== "negotiating" && tx.status !== "agreement_pending") return null;

  const listing = db.listings.find((l) => l.id === tx.listing_id);
  if (!listing) return null;

  const base = db.agreements.find(
    (a) => a.id === tx.current_agreement_id && a.state === "pending_signatures",
  );
  const supplierName =
    db.profiles.find((p) => p.id === tx.supplier_id)?.full_name ?? "Penjual";
  const buyerName = db.profiles.find((p) => p.id === tx.buyer_id)?.full_name ?? "Pembeli";
  const baseTerms = base
    ? parseTerms(base, tx.type, {
        supplierId: tx.supplier_id,
        buyerId: tx.buyer_id,
        supplierName,
        buyerName,
      })
    : null;
  const schedule = fromScheduledIso(base?.scheduled_at ?? null);

  // Pada revisi, kuantitas transaksi ini belum ditahan (baru ditahan saat
  // terkunci), jadi batasnya adalah stok bebas listing.
  const maxQuantity = Math.max(0, listing.quantity_available - listing.quantity_reserved);

  let barter: AgreementComposerData["barter"] = null;
  let barterDefaults: AgreementComposerData["defaults"]["barter"] = null;
  if (tx.type === "barter") {
    const offer = db.barter_offers.find((o) => o.transaction_id === tx.id);
    const items = db.barter_offer_items.filter((i) => i.offer_id === offer?.id);
    const stock = await ownInventoryStock(
      items.map((i) => i.inventory_item_id),
      viewerId,
    );
    barter = {
      supplierItem: {
        name: listing.title,
        unit: listing.unit,
        // Nilai acuan per satuan dari snapshot penawaran — angka yang sudah
        // dilihat kedua pihak di panel arbiter — bukan kolom privat
        // `listings.barter_reference_value` (BR-09).
        valuePerUnit: offerValuePerUnit(offer),
      },
      buyerItems: items.map((item) => {
        const inventory = item.inventory_item_id
          ? stock.get(item.inventory_item_id)
          : undefined;
        return {
          key: item.id,
          name: item.item_name_snapshot,
          unit: item.unit_snapshot,
          valuePerUnit: item.reference_value_per_unit_snapshot,
          maxQuantity: inventory ? inventory.quantity : null,
        };
      }),
    };
    const balance = baseTerms?.kind === "barter" ? baseTerms.balancePayment : null;
    barterDefaults = {
      supplierQuantity:
        baseTerms?.kind === "barter"
          ? (baseTerms.supplierSide[0]?.quantity ?? offer?.requested_quantity ?? 1)
          : (offer?.requested_quantity ?? 1),
      buyerItems: items.map((item) => ({
        key: item.id,
        quantity:
          baseTerms?.kind === "barter"
            ? (baseTerms.buyerSide.find((b) => b.name === item.item_name_snapshot)
                ?.quantity ?? 0)
            : item.quantity,
      })),
      balanceAmount: balance?.amount ?? offer?.balance_payment_amount ?? 0,
      balancePayer:
        balance?.payer ??
        (offer?.balance_payer_id === tx.supplier_id ? "supplier" : "buyer"),
    };
  }

  return {
    transactionId: tx.id,
    type: tx.type,
    mode: base ? "revise" : "create",
    baseAgreementId: base?.id ?? null,
    baseVersion: base?.version ?? null,
    baseHasSignatures: base
      ? db.agreement_signatures.some((s) => s.agreement_id === base.id)
      : false,
    listing: {
      title: listing.title,
      unit: listing.unit,
      pricePerUnit: listing.price_per_unit,
      maxQuantity: Math.max(maxQuantity, tx.quantity ?? 0),
    },
    serviceFeePercent: serverEnv.PLATFORM_SERVICE_FEE_PERCENT,
    supplierName,
    buyerName,
    defaults: {
      deliveryMethod: base?.delivery_method ?? "seller_delivery",
      scheduledDate: schedule.date,
      scheduledTime: schedule.time,
      note: base?.note ?? "",
      sale:
        tx.type === "sale"
          ? {
              quantity:
                baseTerms?.kind === "sale" ? baseTerms.quantity : (tx.quantity ?? 1),
              unitPrice:
                baseTerms?.kind === "sale"
                  ? baseTerms.unitPrice
                  : (tx.unit_price ?? listing.price_per_unit ?? 0),
            }
          : null,
      barter: barterDefaults,
    },
    barter,
  };
}

/** Nilai acuan per satuan barang yang diminta, dari snapshot penawaran. */
export function offerValuePerUnit(
  offer:
    | Pick<Tables<"barter_offers">, "requested_value_total" | "requested_quantity">
    | undefined,
): number {
  if (!offer || offer.requested_quantity <= 0) return 0;
  return Math.round(offer.requested_value_total / offer.requested_quantity);
}

/**
 * Stok inventaris milik pengguna untuk item-item penawaran. RLS
 * `inventory_all_own`: baris milik orang lain tidak pernah kembali, sehingga
 * penjual tidak melihat stok inventaris penawar.
 */
async function ownInventoryStock(
  ids: (string | null)[],
  viewerId: string,
): Promise<Map<string, { quantity: number }>> {
  const wanted = ids.filter((id): id is string => Boolean(id));
  const result = new Map<string, { quantity: number }>();
  if (wanted.length === 0) return result;
  const supabase = await createClient();
  const { data } = await supabase
    .from("inventory_items")
    .select("id, quantity")
    .in("id", wanted)
    .eq("owner_id", viewerId);
  for (const row of data ?? []) result.set(row.id, { quantity: row.quantity });
  return result;
}
