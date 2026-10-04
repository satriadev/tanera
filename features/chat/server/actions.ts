"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { newId, nowIso } from "@/lib/mock/db";
import { insertMessage } from "@/lib/mock/rpc";
import { dbFor } from "@/lib/mock/viewer";
import { err, ok, type ActionResult } from "@/lib/result";

import {
  fetchMessagesSchema,
  openThreadSchema,
  sendMessageSchema,
  threadIdSchema,
} from "../schema";
import type { ChatMessage } from "../types";
import { toChatMessage } from "./mappers";

/**
 * Server Action obrolan — DEAL-01, DEAL-02.
 *
 * `fetchMessagesSince` adalah jalur polling 10 detik (SPEC.md §9.10) dan
 * pembacaan susulan setelah Realtime memberi tahu ada pesan baru. Ia hanya
 * membaca, tetapi tetap memeriksa keanggotaan ruang seperti aksi lain.
 */

function isThreadParty(
  thread: { supplier_id: string; buyer_id: string },
  userId: string,
) {
  return thread.supplier_id === userId || thread.buyer_id === userId;
}

export async function sendMessage(input: unknown): Promise<ActionResult<ChatMessage>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = sendMessageSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const db = dbFor(user);
  const thread = db.chat_threads.find((t) => t.id === parsed.data.threadId);
  if (!thread || !isThreadParty(thread, user.id)) return err("NOT_FOUND"); // 3

  // 4 — BE: unggah gambar ke Storage lebih dulu (path `<uid>/<uuid>.jpg`),
  //     lalu insert `chat_messages` { thread_id, sender_id, kind, body,
  //     attachment_path }. Trigger `chat_messages_touch_thread` memperbarui
  //     `last_message_at`.
  const row = insertMessage(db, {
    threadId: thread.id,
    senderId: user.id,
    kind: parsed.data.image ? "image" : "text",
    body: parsed.data.body.length > 0 ? parsed.data.body : null,
    attachmentPath: parsed.data.image,
  });

  // 5 — daftar obrolan memuat pratinjau pesan terakhir.
  revalidatePath("/obrolan");
  return ok(toChatMessage(db, row, user.id));
}

export async function fetchMessagesSince(
  input: unknown,
): Promise<
  ActionResult<{ messages: ChatMessage[]; counterpartLastReadAt: string | null }>
> {
  const user = await requireOnboardedUser();

  const parsed = fetchMessagesSchema.safeParse(input);
  if (!parsed.success) return err("VALIDATION_FAILED");

  const db = dbFor(user);
  const thread = db.chat_threads.find((t) => t.id === parsed.data.threadId);
  if (!thread || !isThreadParty(thread, user.id)) return err("NOT_FOUND");

  const messages = db.chat_messages
    .filter((m) => m.thread_id === thread.id && m.created_at > parsed.data.after)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((m) => toChatMessage(db, m, user.id));

  return ok({
    messages,
    counterpartLastReadAt:
      thread.supplier_id === user.id
        ? thread.buyer_last_read_at
        : thread.supplier_last_read_at,
  });
}

export async function markThreadRead(input: unknown): Promise<ActionResult> {
  const user = await requireOnboardedUser();

  const parsed = threadIdSchema.safeParse(input);
  if (!parsed.success) return err("VALIDATION_FAILED");

  const db = dbFor(user);
  const thread = db.chat_threads.find((t) => t.id === parsed.data.threadId);
  if (!thread || !isThreadParty(thread, user.id)) return err("NOT_FOUND");

  // BE: update chat_threads set supplier_last_read_at | buyer_last_read_at = now()
  if (thread.supplier_id === user.id) thread.supplier_last_read_at = nowIso();
  else thread.buyer_last_read_at = nowIso();

  revalidatePath("/obrolan");
  return ok();
}

/**
 * `Tanya Supplier` di halaman listing — membuka (atau membuat) ruang obrolan
 * tanpa transaksi. Satu pasangan pengguna + satu listing = satu ruang.
 */
export async function openThread(
  input: unknown,
): Promise<ActionResult<{ threadId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = openThreadSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  const db = dbFor(user);
  const listing = db.listings.find((l) => l.id === parsed.data.listingId);
  if (!listing || listing.status !== "active") return err("LISTING_NOT_ACTIVE");
  if (listing.supplier_id === user.id) return err("LISTING_OWN_ITEM"); // 3 — BR-03

  const existing = db.chat_threads.find(
    (t) => t.listing_id === listing.id && t.buyer_id === user.id,
  );
  if (existing) return ok({ threadId: existing.id });

  // 4 — BE: insert chat_threads (unik listing_id + buyer_id; on conflict do nothing)
  const thread = {
    id: newId(),
    listing_id: listing.id,
    supplier_id: listing.supplier_id,
    buyer_id: user.id,
    transaction_id: null,
    last_message_at: null,
    supplier_last_read_at: null,
    buyer_last_read_at: nowIso(),
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.chat_threads.push(thread);

  revalidatePath("/obrolan"); // 5
  return ok({ threadId: thread.id });
}
