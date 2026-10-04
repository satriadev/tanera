"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { loadTradeData } from "@/lib/trade/data";
import { rpcErrorCode } from "@/lib/trade/helpers";

import {
  fetchMessagesSchema,
  openThreadSchema,
  sendMessageSchema,
  threadIdSchema,
} from "../schema";
import type { ChatMessage } from "../types";
import { CHAT_IMAGES_BUCKET, signChatImages } from "./images";
import { toChatMessage } from "./mappers";

/**
 * Server Action obrolan — DEAL-01, DEAL-02.
 *
 * Pesan teks/gambar di-insert langsung ke `chat_messages`: kebijakan
 * `chat_messages_insert_party` memastikan pengirim adalah diri sendiri, pihak
 * ruang, dan bukan pesan sistem. Ruang obrolan dibuat dan ditandai dibaca
 * lewat RPC (`open_thread`, `mark_thread_read`).
 */

const MIME_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Data URL yang sudah dikompresi klien → berkas di bucket privat. */
async function uploadChatImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  threadId: string,
  userId: string,
  dataUrl: string,
): Promise<string | null> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!match?.[1] || !match[2]) return null;
  const contentType = match[1];
  const path = `${threadId}/${userId}/${crypto.randomUUID()}.${MIME_EXTENSION[contentType]}`;

  const { error } = await supabase.storage
    .from(CHAT_IMAGES_BUCKET)
    .upload(path, Buffer.from(match[2], "base64"), { contentType, upsert: false });
  if (error) {
    logger.error("chat.uploadChatImage gagal", { message: error.message });
    return null;
  }
  return path;
}

export async function sendMessage(input: unknown): Promise<ActionResult<ChatMessage>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = sendMessageSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data: thread } = await supabase
    .from("chat_threads")
    .select("id")
    .eq("id", parsed.data.threadId)
    .maybeSingle();
  if (!thread) return err("NOT_FOUND"); // 3 — RLS: hanya pihak ruang yang melihatnya

  const attachmentPath = parsed.data.image
    ? await uploadChatImage(supabase, thread.id, user.id, parsed.data.image)
    : null;
  if (parsed.data.image && !attachmentPath) return err("MESSAGE_SEND_FAILED");

  const { data: row, error } = await supabase // 4
    .from("chat_messages")
    .insert({
      thread_id: thread.id,
      sender_id: user.id,
      kind: attachmentPath ? "image" : "text",
      body: parsed.data.body.length > 0 ? parsed.data.body : null,
      attachment_path: attachmentPath,
    })
    .select(
      "id, thread_id, sender_id, kind, body, attachment_path, agreement_id, created_at",
    )
    .single();
  if (error || !row) {
    // AUTH-10: trigger `chat_messages_reject_blocked` menolak pesan antar
    // pengguna yang saling memblokir.
    if (error?.code === "TB403") return err("USER_BLOCKED");
    logger.error("chat.sendMessage gagal", { code: error?.code });
    return err("MESSAGE_SEND_FAILED");
  }

  // 5 — daftar obrolan memuat pratinjau pesan terakhir.
  revalidatePath("/obrolan");
  const { db } = await loadTradeData({ threadIds: [thread.id] });
  return ok(toChatMessage(db, row, user.id, await signChatImages([row])));
}

/**
 * Pesan setelah waktu tertentu — dipanggil hook obrolan setelah Realtime
 * memberi tahu ada pesan baru, dan sebagai cadangan polling (SPEC.md §9.10).
 */
export async function fetchMessagesSince(
  input: unknown,
): Promise<
  ActionResult<{ messages: ChatMessage[]; counterpartLastReadAt: string | null }>
> {
  const user = await requireOnboardedUser();

  const parsed = fetchMessagesSchema.safeParse(input);
  if (!parsed.success) return err("VALIDATION_FAILED");

  const { db } = await loadTradeData({ threadIds: [parsed.data.threadId] });
  const thread = db.chat_threads.find((t) => t.id === parsed.data.threadId);
  if (!thread) return err("NOT_FOUND");

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("chat_messages")
    .select(
      "id, thread_id, sender_id, kind, body, attachment_path, agreement_id, created_at",
    )
    .eq("thread_id", thread.id)
    .gt("created_at", parsed.data.after)
    .order("created_at");
  if (error) return err("UNKNOWN");

  const imageUrls = await signChatImages(rows);
  return ok({
    messages: rows.map((m) => toChatMessage(db, m, user.id, imageUrls)),
    counterpartLastReadAt:
      thread.supplier_id === user.id
        ? thread.buyer_last_read_at
        : thread.supplier_last_read_at,
  });
}

export async function markThreadRead(input: unknown): Promise<ActionResult> {
  await requireOnboardedUser(); // 1

  const parsed = threadIdSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  // 3 + 4 — fungsi hanya memperbarui penanda milik pemanggil di ruangnya sendiri.
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_thread_read", {
    p_thread_id: parsed.data.threadId,
  });
  if (error) return err(rpcErrorCode("chat.markThreadRead", error));

  revalidatePath("/obrolan"); // 5
  return ok();
}

/**
 * `Tanya Supplier` di halaman listing — membuka (atau memakai ulang) ruang
 * obrolan tanpa transaksi. Satu pasangan pengguna + satu listing = satu ruang.
 */
export async function openThread(
  input: unknown,
): Promise<ActionResult<{ threadId: string }>> {
  await requireOnboardedUser(); // 1

  const parsed = openThreadSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  // 3 + 4 — `open_thread` menolak listing tidak aktif dan milik sendiri (BR-03).
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_thread", {
    p_listing_id: parsed.data.listingId,
  });
  if (error || !data) {
    return err(
      rpcErrorCode("chat.openThread", error, {
        P0002: "LISTING_NOT_ACTIVE",
        "23514": "LISTING_OWN_ITEM",
      }),
    );
  }

  revalidatePath("/obrolan"); // 5
  return ok({ threadId: data as unknown as string });
}
