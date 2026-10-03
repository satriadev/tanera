"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { logger } from "@/lib/logger";
import { markHelpfulSchema } from "../schema";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Actions untuk Plant Doctor.
 */

/**
 * Tandai diagnosis sebagai membantu.
 * SPEC.md §4.9 — aksi `Tandai Membantu`.
 */
export async function markDiagnosisHelpful(input: unknown): Promise<ActionResult<void>> {
  const user = await requireUser(); // 1 autentikasi

  const parsed = markHelpfulSchema.safeParse(input); // 2 validasi
  if (!parsed.success) return err("VALIDATION_FAILED");

  const { diagnosisId } = parsed.data;

  const supabase = await createClient();

  // 3 otorisasi: pastikan diagnosis milik pengguna
  const { data: existing, error: fetchError } = await supabase
    .from("plant_diagnoses")
    .select("id")
    .eq("id", diagnosisId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    logger.error("markDiagnosisHelpful: gagal cek kepemilikan", {
      error: fetchError.message,
    });
    return err("UNKNOWN");
  }

  if (!existing) return err("NOT_FOUND");

  // 4 mutasi
  const { error: updateError } = await supabase
    .from("plant_diagnoses")
    .update({ marked_helpful: true })
    .eq("id", diagnosisId)
    .eq("user_id", user.id);

  if (updateError) {
    logger.error("markDiagnosisHelpful: gagal update", { error: updateError.message });
    return err("UNKNOWN");
  }

  // 5 invalidasi
  revalidatePath(`/dokter-tanaman/${diagnosisId}`);

  return ok();
}

/**
 * Kirim hasil diagnosis ke forum sebagai kiriman `Tanya Masalah`.
 * DOC-07 P1 — stub sementara Surnan belum mengerjakan @/features/forum.
 * TODO(Surnan): ganti stub ini dengan impor dari @/features/forum.
 */
export async function askCommunityFromDiagnosis(input: {
  diagnosisId: string;
  title: string;
  body: string;
}): Promise<ActionResult<{ postId: string }>> {
  await requireUser(); // 1 autentikasi

  logger.info("askCommunityFromDiagnosis: stub — menunggu @/features/forum dari Surnan", {
    diagnosisId: input.diagnosisId,
  });

  // TODO(Surnan): implementasi nyata — buat forum_posts dengan diagnosis_id
  // Kontrak: createForumPost({ kind: 'question', title, body, diagnosisId })
  // → { postId: string }

  return err("NOT_FOUND");
}
