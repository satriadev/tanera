"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth/guards";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import { markNotificationReadSchema, updatePreferenceSchema } from "../schema";

/**
 * Server Action notifikasi.
 *
 * Notifikasi tidak pernah DIBUAT dari sini — hanya `create_notification()` di
 * database yang menulisnya. Pengguna hanya boleh menandai sudah dibaca dan
 * mengatur preferensinya sendiri (RLS `notifications_update_own`,
 * `notification_preferences_all_own`).
 */

export async function markNotificationRead(input: unknown): Promise<ActionResult> {
  const user = await requireUser(); // 1

  const parsed = markNotificationReadSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  // 3 — kepemilikan: filter user_id ikut di kueri, bukan hanya RLS.
  const supabase = await createClient();
  const { error } = await supabase // 4
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data.notificationId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    logger.error("notification.markNotificationRead gagal", { code: error.code });
    return err("UNKNOWN");
  }

  revalidatePath("/notifikasi"); // 5
  return ok();
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const user = await requireUser(); // 1
  // 2 — tanpa masukan. 3 — hanya baris milik sendiri.
  const supabase = await createClient();
  const { error } = await supabase // 4
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    logger.error("notification.markAllNotificationsRead gagal", { code: error.code });
    return err("UNKNOWN");
  }

  revalidatePath("/notifikasi"); // 5
  return ok();
}

/** Satu sakelar preferensi — berlaku seketika, tanpa tombol Simpan. */
export async function updateNotificationPreference(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser(); // 1

  const parsed = updatePreferenceSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  // 3 — baris preferensi selalu milik pemanggil (user_id dari sesi).
  const supabase = await createClient();
  const { error } = await supabase // 4
    .from("notification_preferences")
    .upsert(
      {
        user_id: user.id,
        // Satu kolom boolean sesuai kunci yang tervalidasi Zod.
        ...({ [parsed.data.key]: parsed.data.enabled } as Partial<
          Record<typeof parsed.data.key, boolean>
        >),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (error) {
    logger.error("notification.updateNotificationPreference gagal", { code: error.code });
    return err("UNKNOWN");
  }

  revalidatePath("/pengaturan/notifikasi"); // 5
  return ok();
}
