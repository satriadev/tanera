import "server-only";

import { notFound } from "next/navigation";

import { CHAT_PAGE_SIZE } from "@/lib/config/constants";
import { loadTradeData } from "@/lib/trade/data";

import type { ChatThreadDetail, ChatThreadSummary, ThreadRoleFilter } from "../types";
import { signChatImages } from "./images";
import { toChatMessage, toThreadSummary } from "./mappers";

/**
 * Kueri fitur obrolan — selalu dinamis, tidak pernah di-cache (SPEC.md §6.11).
 * Sumber data: Supabase lewat `loadTradeData` (RLS pihak ruang obrolan).
 */

export async function listThreads(
  role: ThreadRoleFilter = "semua",
): Promise<ChatThreadSummary[]> {
  const { user, db } = await loadTradeData({ allThreads: true, messages: "latest" });

  return db.chat_threads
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
  const { user, db } = await loadTradeData({ threadIds: [threadId], messages: "all" });
  const thread = db.chat_threads.find((t) => t.id === threadId);
  // Ruang milik orang lain → 404, tidak pernah 403 (SPEC.md §4.10).
  if (!thread) notFound();

  const summary = toThreadSummary(db, thread, user.id);
  const rows = db.chat_messages
    .filter((m) => m.thread_id === thread.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(-CHAT_PAGE_SIZE);
  const imageUrls = await signChatImages(rows);

  return {
    ...summary,
    messages: rows.map((m) => toChatMessage(db, m, user.id, imageUrls)),
    counterpartLastReadAt:
      summary.viewerRole === "supplier"
        ? thread.buyer_last_read_at
        : thread.supplier_last_read_at,
  };
}
