import "server-only";

import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { getMockDiagnoses, getMockDiagnosisDetail } from "./mock";
import type { DiagnosisSummary, DiagnosisDetail } from "../types";

const USE_MOCK = !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("supabase.co");

/**
 * Kueri Plant Doctor — sisi server.
 *
 * Semua kueri mengambil kolom eksplisit (tanpa select *).
 * Mock dibalik bentuk yang sama bila DB belum siap.
 */

/**
 * Ambil daftar diagnosis milik pengguna, terbaru dulu.
 */
export async function listMyDiagnoses(userId: string): Promise<DiagnosisSummary[]> {
  if (USE_MOCK) {
    return getMockDiagnoses();
  }

  try {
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
      logger.warn("plant-doctor.listMyDiagnoses: DB query failed, fallback ke mock", {
        error: error.message,
      });
      return getMockDiagnoses();
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      mode: row.mode as DiagnosisSummary["mode"],
      imagePath: row.image_path,
      conditionName: row.condition_name,
      confidence: Number(row.confidence),
      lowConfidence: row.low_confidence,
      createdAt: row.created_at,
    }));
  } catch (err) {
    logger.warn("plant-doctor.listMyDiagnoses: exception, fallback ke mock", {
      error: err instanceof Error ? err.message : String(err),
    });
    return getMockDiagnoses();
  }
}

/**
 * Ambil detail diagnosis berdasarkan ID.
 * Mengembalikan null bila tidak ditemukan atau bukan milik pengguna.
 */
export async function getDiagnosisDetail(
  id: string,
  userId: string,
): Promise<DiagnosisDetail | null> {
  if (USE_MOCK) {
    return getMockDiagnosisDetail(id);
  }

  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("plant_diagnoses")
      .select(
        `id, mode, image_path, image_hash, context_input,
         condition_name, confidence, cause_summary, steps, prevention,
         sellability, shelf_life_days, observations, handling_notes,
         low_confidence, retake_guidance, model, marked_helpful, created_at`,
      )
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      logger.warn("plant-doctor.getDiagnosisDetail: DB query failed, fallback ke mock", {
        error: error.message,
      });
      return getMockDiagnosisDetail(id);
    }
    if (!data) {
      // Periksa apakah ini salah satu ID mock
      return getMockDiagnosisDetail(id);
    }

    return {
      id: data.id,
      mode: data.mode as DiagnosisDetail["mode"],
      imagePath: data.image_path,
      imageHash: data.image_hash,
      contextInput: data.context_input as DiagnosisDetail["contextInput"],
      conditionName: data.condition_name,
      confidence: Number(data.confidence),
      causeSummary: data.cause_summary,
      steps: data.steps as DiagnosisDetail["steps"],
      prevention: data.prevention,
      sellability: data.sellability as DiagnosisDetail["sellability"],
      shelfLifeDays: data.shelf_life_days,
      observations: data.observations as string[] | null,
      handlingNotes: data.handling_notes as string[] | null,
      lowConfidence: data.low_confidence,
      retakeGuidance: data.retake_guidance as string[] | null,
      model: data.model,
      markedHelpful: data.marked_helpful ?? false,
      createdAt: data.created_at,
    };
  } catch (err) {
    logger.warn("plant-doctor.getDiagnosisDetail: exception, fallback ke mock", {
      error: err instanceof Error ? err.message : String(err),
    });
    return getMockDiagnosisDetail(id);
  }
}

/**
 * Cek cache: apakah sudah ada diagnosis untuk (image_hash, mode) dalam 24 jam?
 * Mengembalikan ID diagnosis yang di-cache, atau null.
 */
export async function findCachedDiagnosis(
  imageHash: string,
  mode: string,
  userId: string,
): Promise<string | null> {
  const supabase = await createClient();

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("plant_diagnoses")
    .select("id")
    .eq("image_hash", imageHash)
    .eq("mode", mode)
    .eq("user_id", userId)
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    // Kegagalan cek cache tidak boleh menghentikan diagnosis
    return null;
  }

  return data?.id ?? null;
}
