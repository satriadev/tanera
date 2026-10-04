import "server-only";

import { toUserSummary, type ProfileSummaryRow } from "@/lib/profile";
import type { Tables } from "@/types/database";

import type { TransactionEvent, ViewerRole } from "../types";

/**
 * Baris database → tipe domain transaksi.
 *
 * Mapper tidak membaca database. Ia menerima baris yang sudah diambil
 * kueri, sehingga tetap sama saat sumber barisnya berganti dari mock ke
 * Supabase.
 */

export function viewerRoleOf(
  tx: Pick<Tables<"transactions">, "supplier_id">,
  viewerId: string,
): ViewerRole {
  return tx.supplier_id === viewerId ? "supplier" : "buyer";
}

export function counterpartIdOf(
  tx: Pick<Tables<"transactions">, "supplier_id" | "buyer_id">,
  viewerId: string,
): string {
  return tx.supplier_id === viewerId ? tx.buyer_id : tx.supplier_id;
}

export function toCounterpart(row: ProfileSummaryRow | undefined) {
  return toUserSummary(row);
}

export function toTransactionEvent(
  row: Tables<"transaction_events">,
  actor: ProfileSummaryRow | undefined,
  viewerId: string,
): TransactionEvent {
  return {
    id: row.id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    actorName: actor?.full_name ?? null,
    actorIsViewer: row.actor_id === viewerId,
    note: row.note,
    createdAt: row.created_at,
  };
}
