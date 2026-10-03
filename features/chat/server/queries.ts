import "server-only";

import { notFound } from "next/navigation";

import { CHAT_PAGE_SIZE } from "@/lib/config/constants";
import { viewerDb } from "@/lib/mock/viewer";

import type { ChatThreadDetail, ChatThreadSummary, ThreadRoleFilter } from "../types";
import { toChatMessage, toThreadSummary } from "./mappers";

/**
 * Kueri fitur obrolan — selalu dinamis, tidak pernah di-cache (SPEC.md §6.11).
 *
 * SUMBER DATA SEMENTARA: `lib/mock`. BE:
 *   chat_threads  .select("id, listing_id, supplier_id, buyer_id, transaction_id,
 *                          last_message_at, supplier_last_read_at, buyer_last_read_at")
 *                 .or(`supplier_id.eq.${uid},buyer_id.eq.${uid}`)
 *                 .order("last_message_at", { ascending: false, nullsFirst: false })
 *   chat_messages .select("id, kind, body, attachment_path, agreement_id, sender_id, created_at")
 *                 .eq("thread_id", id).order("created_at", { ascending: false })
 *                 .limit(CHAT_PAGE_SIZE)   ← lalu dibalik
 * Jumlah belum dibaca sebaiknya dihitung di database (view atau RPC), bukan
 * dengan memuat semua pesan.
 */

export async function listThreads(
  role: ThreadRoleFilter = "semua",
): Promise<ChatThreadSummary[]> {
  const { user, db } = await viewerDb();

  return db.chat_threads
    .filter((t) => t.supplier_id === user.id || t.buyer_id === user.id)
    .filter((t) => {
      if (role === "beli") return t.buyer_id === user.id;
      if (role === "jual") return t.supplier_id === user.id;
      return true;
    })
    .sort((a, b) =>
      (b.last_message_at ?? b.created_at).localeCompare(
        a.last_message_at ?? a.created_at,
      ),
    )
    .map((t) => toThreadSummary(db, t, user.id));
}

/** Jumlah ruang dengan pesan belum dibaca — untuk lencana navigasi `Pesan`. */
export async function countUnreadThreads(): Promise<number> {
  const threads = await listThreads();
  return threads.filter((t) => t.unreadCount > 0).length;
}

export async function getThread(threadId: string): Promise<ChatThreadDetail> {
  const { user, db } = await viewerDb();
  const thread = db.chat_threads.find((t) => t.id === threadId);
  // Ruang milik orang lain → 404, tidak pernah 403 (SPEC.md §4.10).
  if (!thread || (thread.supplier_id !== user.id && thread.buyer_id !== user.id))
    notFound();

  const summary = toThreadSummary(db, thread, user.id);
  const messages = db.chat_messages
    .filter((m) => m.thread_id === thread.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(-CHAT_PAGE_SIZE)
    .map((m) => toChatMessage(db, m, user.id));

  return {
    ...summary,
    messages,
    counterpartLastReadAt:
      summary.viewerRole === "supplier"
        ? thread.buyer_last_read_at
        : thread.supplier_last_read_at,
  };
}
