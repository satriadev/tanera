"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole, requireUser } from "@/lib/auth/guards";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import { createReportSchema, resolveReportSchema, setFeatureFlagSchema } from "../schema";

/**
 * Menutup laporan: ditindaklanjuti atau diabaikan, selalu dengan alasan.
 * Constraint `reports_handled_complete` mewajibkan `handled_by` dan
 * `handled_at` terisi untuk status selain `open`.
 */
export async function resolveReport(input: unknown): Promise<ActionResult> {
  const user = await requireRole("moderator"); // 1 + 3 (peran)

  const parsed = resolveReportSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase // 4 — hanya laporan yang masih terbuka
    .from("reports")
    .update({
      status: parsed.data.status,
      note: parsed.data.note,
      handled_by: user.id,
      handled_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.reportId)
    .eq("status", "open")
    .select("id");

  if (error) {
    logger.error("moderation.resolveReport gagal", { code: error.code });
    return err("UNKNOWN");
  }
  if (data.length === 0) return err("NOT_FOUND");

  revalidatePath("/admin/laporan"); // 5
  return ok();
}

/**
 * FRM-10 — warga melaporkan kiriman, komentar, listing, atau pengguna.
 * Satu laporan per pelapor per konten (unique di tabel `reports`).
 */
export async function createReport(input: unknown): Promise<ActionResult> {
  const user = await requireUser(); // 1 — cukup login, forum boleh tanpa verifikasi (AUTH-02)

  const parsed = createReportSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  // 3 — tidak melaporkan diri sendiri sebagai pengguna.
  if (parsed.data.targetType === "user" && parsed.data.targetId === user.id) {
    return err("FORBIDDEN");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({
    // 4
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
  });

  if (error) {
    if (error.code === "23505") return err("REPORT_ALREADY_SENT");
    logger.error("moderation.createReport gagal", { code: error.code });
    return err("UNKNOWN");
  }

  revalidatePath("/admin/laporan"); // 5
  return ok();
}

/**
 * Menyalakan/mematikan satu feature flag — SPEC.md §4.5, §10.7. Berlaku
 * seketika untuk `callAi` tanpa deploy ulang.
 */
export async function setFeatureFlag(input: unknown): Promise<ActionResult> {
  const user = await requireRole("moderator"); // 1 + 3 (peran)

  const parsed = setFeatureFlagSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase // 4
    .from("feature_flags")
    .update({ enabled: parsed.data.enabled })
    .eq("key", parsed.data.key)
    .select("key");

  if (error) {
    logger.error("moderation.setFeatureFlag gagal", { code: error.code });
    return err("UNKNOWN");
  }
  if (data.length === 0) return err("NOT_FOUND");

  logger.info("moderation.setFeatureFlag", {
    key: parsed.data.key,
    enabled: parsed.data.enabled,
    by: user.id,
  });
  revalidatePath("/admin/flag"); // 5
  return ok();
}
