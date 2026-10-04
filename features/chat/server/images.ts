import "server-only";

import { SIGNED_IMAGE_URL_TTL_SECONDS } from "@/lib/config/constants";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/** Bucket privat gambar obrolan. Path: `<thread_id>/<user_id>/<berkas>`. */
export const CHAT_IMAGES_BUCKET = "chat-images";

/**
 * URL bertanda tangan untuk lampiran gambar. Bucket privat: hanya pihak ruang
 * obrolan yang dapat membaca (kebijakan `chat_images_select_party`). Gagal
 * membuat URL tidak menggagalkan halaman — gambar tampil sebagai kotak kosong.
 */
export async function signChatImages(
  rows: Pick<Tables<"chat_messages">, "attachment_path">[],
): Promise<Map<string, string>> {
  const paths = [
    ...new Set(rows.map((r) => r.attachment_path).filter((p): p is string => Boolean(p))),
  ];
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(CHAT_IMAGES_BUCKET)
    .createSignedUrls(paths, SIGNED_IMAGE_URL_TTL_SECONDS);
  if (error) {
    logger.warn("chat: URL gambar bertanda tangan gagal dibuat", {
      message: error.message,
    });
    return urls;
  }
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}
