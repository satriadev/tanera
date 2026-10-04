import "server-only";

import { z } from "zod";

import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

import type { DiagnosisDetail, DiagnosisSummary } from "../types";

/**
 * Kueri Plant Doctor — DOC-01 sampai DOC-07.
 *
 * Kolom eksplisit, RLS hanya pemilik. Gambar ada di bucket privat
 * `plant-scans`; yang keluar dari lapisan ini hanya URL bertanda tangan
 * berumur pendek, tidak pernah URL publik (SPEC.md §9.8).
 */

const SIGNED_URL_TTL_S = 3600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const stepsSchema = z
  .array(
    z.object({
      order: z.number(),
      action: z.string(),
      materials: z.array(z.string()),
      timing: z.string(),
    }),
  )
  .length(3);
const stringList = z.array(z.string());
const contextSchema = z
  .object({
    plantType: z.string().optional(),
    plantAge: z.string().optional(),
    growingMedium: z.string().optional(),
    symptoms: z.string().optional(),
  })
  .nullable();

/** Daftar diagnosis milik pengguna, terbaru dulu. Gagal → melempar (ErrorState). */
export async function listMyDiagnoses(userId: string): Promise<DiagnosisSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("plant_diagnoses")
    .select(
      "id, mode, image_path, condition_name, confidence, low_confidence, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    logger.error("plant-doctor.listMyDiagnoses gagal", { code: error.code });
    throw new AppError("UNKNOWN", { cause: error });
  }

  return data.map((row) => ({
    id: row.id,
    mode: row.mode,
    imagePath: row.image_path,
    conditionName: row.condition_name,
    confidence: Number(row.confidence ?? 0),
    lowConfidence: row.low_confidence,
    createdAt: row.created_at,
  }));
}

/** Detail satu diagnosis. `null` bila tidak ada atau bukan milik pengguna. */
export async function getDiagnosisDetail(
  id: string,
  userId: string,
): Promise<DiagnosisDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("plant_diagnoses")
    .select(
      "id, mode, image_path, image_hash, context_input, condition_name, confidence, cause_summary, steps, prevention, sellability, shelf_life_days, observations, handling_notes, low_confidence, retake_guidance, model, marked_helpful, created_at",
    )
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logger.error("plant-doctor.getDiagnosisDetail gagal", { code: error.code });
    throw new AppError("UNKNOWN", { cause: error });
  }
  if (!data) return null;

  const { data: signed } = await supabase.storage
    .from("plant-scans")
    .createSignedUrl(data.image_path, SIGNED_URL_TTL_S);

  const list = (value: unknown) => {
    const parsed = stringList.safeParse(value);
    return parsed.success ? parsed.data : null;
  };
  const steps = stepsSchema.safeParse(data.steps);
  const context = contextSchema.safeParse(data.context_input);

  return {
    id: data.id,
    mode: data.mode,
    imagePath: data.image_path,
    imageUrl: signed?.signedUrl ?? null,
    imageHash: data.image_hash ?? "",
    contextInput: context.success ? context.data : null,
    conditionName: data.condition_name,
    confidence: Number(data.confidence ?? 0),
    causeSummary: data.cause_summary,
    // DOC-03: tepat 3 langkah, atau tidak ada sama sekali.
    steps: steps.success ? steps.data : null,
    prevention: data.prevention,
    sellability: data.sellability,
    shelfLifeDays: data.shelf_life_days,
    observations: list(data.observations),
    handlingNotes: list(data.handling_notes),
    lowConfidence: data.low_confidence,
    retakeGuidance: list(data.retake_guidance),
    model: data.model,
    markedHelpful: data.marked_helpful ?? false,
    createdAt: data.created_at,
  };
}

/**
 * Cache: diagnosis untuk (image_hash, mode) milik pengguna dalam 24 jam
 * (SPEC.md §9.8). Gagal → `null`; cek cache tidak boleh menghentikan diagnosis.
 */
export async function findCachedDiagnosis(
  imageHash: string,
  mode: "disease" | "harvest_quality",
  userId: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("plant_diagnoses")
    .select("id")
    .eq("image_hash", imageHash)
    .eq("mode", mode)
    .eq("user_id", userId)
    .gte("created_at", new Date(Date.now() - 24 * 3_600_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return data?.id ?? null;
}
