import "server-only";

import { requireVerifiedUser } from "@/lib/auth/guards";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import { err, ok, type ActionResult } from "@/lib/result";

import { DEFAULT_PREFERENCES, NOTIFICATION_PAGE_SIZE } from "../constants";
import type { NotificationPreferences, NotificationView } from "../types";

/**
 * Kueri notifikasi — Supabase.
 *
 * RLS `notifications_select_own` membatasi baris ke pemilik; filter `user_id`
 * di sini tetap dipasang supaya niatnya terbaca dan indeks terpakai.
 */

export async function listNotifications(): Promise<ActionResult<NotificationView[]>> {
  const user = await requireVerifiedUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, link_path, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_PAGE_SIZE);

  if (error) {
    logger.error("notification.listNotifications gagal", { code: error.code });
    return err("UNKNOWN");
  }

  return ok(
    data.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      linkPath: row.link_path,
      read: row.read_at !== null,
      createdAt: row.created_at,
    })),
  );
}

/** Jumlah belum dibaca — untuk lencana di navigasi. Gagal dianggap nol. */
export async function countUnreadNotifications(): Promise<number> {
  const user = await requireVerifiedUser();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  return count ?? 0;
}

/**
 * Preferensi notifikasi. Baris dibuat trigger saat profil dibuat; bila belum
 * ada, semua kelompok dianggap menyala (nilai bawaan tabel).
 */
export async function getNotificationPreferences(): Promise<
  ActionResult<NotificationPreferences>
> {
  const user = await requireVerifiedUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notification_preferences")
    .select("transaction, chat, forum, weather")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    logger.error("notification.getNotificationPreferences gagal", { code: error.code });
    return err("UNKNOWN");
  }

  return ok(data ?? { ...DEFAULT_PREFERENCES });
}
