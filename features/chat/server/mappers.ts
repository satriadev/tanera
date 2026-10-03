import "server-only";

import { STORAGE_BUCKETS, publicStorageUrl } from "@/lib/storage";

import type {
  AgreementCardData,
  AgreementCardItem,
} from "@/components/shared/AgreementCard";
import { barterTermsSchema, saleTermsSchema } from "@/features/agreement";
import type { MockDb } from "@/lib/mock/db";
import { toUserSummary } from "@/lib/profile";
import type { Tables } from "@/types/database";

import type { ChatMessage, ChatThreadSummary } from "../types";

/**
 * Baris obrolan → tipe domain.
 *
 * Kartu kesepakatan dibangun dari baris `agreements` + `agreement_signatures`
 * yang dirujuk pesan ber-`kind = 'agreement'`. BE: ambil lewat join
 * `chat_messages(…, agreements(id, version, state, terms, delivery_method,
 * scheduled_at, agreement_signatures(signer_id, signed_at)))`.
 */

export function previewOf(row: Tables<"chat_messages">): string {
  if (row.kind === "agreement") return "Kartu kesepakatan";
  if (row.kind === "image") return row.body ? `Gambar · ${row.body}` : "Gambar";
  return row.body ?? "";
}

export function toThreadSummary(
  db: MockDb,
  thread: Tables<"chat_threads">,
  viewerId: string,
): ChatThreadSummary {
  const viewerRole = thread.supplier_id === viewerId ? "supplier" : "buyer";
  const counterpartId = viewerRole === "supplier" ? thread.buyer_id : thread.supplier_id;
  const listing = db.listings.find((l) => l.id === thread.listing_id);
  const tx = db.transactions.find((t) => t.id === thread.transaction_id);

  const messages = db.chat_messages.filter((m) => m.thread_id === thread.id);
  const last = messages.reduce<Tables<"chat_messages"> | undefined>(
    (latest, m) => (!latest || m.created_at > latest.created_at ? m : latest),
    undefined,
  );
  const lastReadAt =
    viewerRole === "supplier" ? thread.supplier_last_read_at : thread.buyer_last_read_at;
  const unreadCount = messages.filter(
    (m) => m.sender_id !== viewerId && (!lastReadAt || m.created_at > lastReadAt),
  ).length;

  return {
    id: thread.id,
    listing: {
      id: thread.listing_id,
      title: listing?.title ?? "Listing tidak tersedia",
      imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, listing?.image_path),
      tradeMode: listing?.trade_mode ?? "sell",
      unit: listing?.unit ?? "",
      pricePerUnit: listing?.price_per_unit ?? null,
    },
    counterpart: toUserSummary(db.profiles.find((p) => p.id === counterpartId)),
    viewerRole,
    lastMessage: last
      ? {
          preview: previewOf(last),
          at: last.created_at,
          fromViewer: last.sender_id === viewerId,
        }
      : null,
    unreadCount,
    transaction: tx ? { id: tx.id, status: tx.status, type: tx.type } : null,
  };
}

export function toChatMessage(
  db: MockDb,
  row: Tables<"chat_messages">,
  viewerId: string,
): ChatMessage {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    // BE: `attachment_path` adalah path Storage privat → buat URL bertanda
    // tangan berdurasi pendek di sini. Mock menyimpan data URL apa adanya.
    imageUrl: row.attachment_path,
    fromViewer: row.sender_id !== null && row.sender_id === viewerId,
    senderName: db.profiles.find((p) => p.id === row.sender_id)?.full_name ?? null,
    createdAt: row.created_at,
    agreement: row.agreement_id ? toAgreementCard(db, row.agreement_id, viewerId) : null,
  };
}

function toAgreementCard(
  db: MockDb,
  agreementId: string,
  viewerId: string,
): AgreementCardData | null {
  const agreement = db.agreements.find((a) => a.id === agreementId);
  if (!agreement) return null;
  const tx = db.transactions.find((t) => t.id === agreement.transaction_id);
  if (!tx) return null;

  const counterpartId = tx.supplier_id === viewerId ? tx.buyer_id : tx.supplier_id;
  const signatures = db.agreement_signatures.filter(
    (s) => s.agreement_id === agreement.id,
  );

  let items: AgreementCardItem[] = [];
  let amount = 0;
  if (tx.type === "sale") {
    const terms = saleTermsSchema.safeParse(agreement.terms);
    if (!terms.success) return null;
    items = [
      {
        side: "supplier",
        name: terms.data.itemName,
        quantity: terms.data.quantity,
        unit: terms.data.unit,
      },
    ];
    amount = terms.data.totalAmount;
  } else {
    const terms = barterTermsSchema.safeParse(agreement.terms);
    if (!terms.success) return null;
    items = [
      ...terms.data.supplierSide.map((i) => ({ side: "supplier" as const, ...pick(i) })),
      ...terms.data.buyerSide.map((i) => ({ side: "buyer" as const, ...pick(i) })),
    ];
    amount = terms.data.balancePayment?.amount ?? 0;
  }

  return {
    transactionId: tx.id,
    version: agreement.version,
    state: agreement.state,
    type: tx.type,
    items,
    amount,
    deliveryMethod: agreement.delivery_method,
    scheduledAt: agreement.scheduled_at,
    viewerSignedAt: signatures.find((s) => s.signer_id === viewerId)?.signed_at ?? null,
    counterpartName:
      db.profiles.find((p) => p.id === counterpartId)?.full_name ?? "mitra Anda",
    counterpartSignedAt:
      signatures.find((s) => s.signer_id === counterpartId)?.signed_at ?? null,
  };
}

function pick(item: { name: string; quantity: number; unit: string }) {
  return { name: item.name, quantity: item.quantity, unit: item.unit };
}
