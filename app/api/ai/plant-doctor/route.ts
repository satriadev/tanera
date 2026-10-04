import "server-only";

import { NextResponse } from "next/server";
import { createHash } from "crypto";

import { getCurrentUser } from "@/lib/auth/session";
import { callAi } from "@/lib/ai/call";
import { checkRateLimit } from "@/lib/ai/usage";
import { guardMaterials } from "@/lib/ai/guards";
import { plantDiseaseSchema, harvestQualitySchema } from "@/lib/ai/schemas";
import {
  buildDiseaseDiagnosisPrompt,
  buildHarvestQualityPrompt,
} from "@/lib/ai/prompts/plantDoctor";
import { plantDoctorInputSchema } from "@/features/plant-doctor";
import { findCachedDiagnosis } from "@/features/plant-doctor/server/queries";
import { logger } from "@/lib/logger";
import { env } from "@/lib/config/env";
import { createClient } from "@/lib/supabase/server";
import type { Json, TablesInsert } from "@/types/database";

/**
 * POST /api/ai/plant-doctor
 *
 * Urutan wajib (SPEC.md §10.1 poin 5, PLAN-SATRIA.md Fase 9.3):
 * 1. Autentikasi
 * 2. Rate limit (20/jam, 60/hari; gagal tertutup)
 * 3. Validasi masukan (path harus diawali <user_id>/ di bucket plant-scans)
 * 4. Unduh gambar & hitung hash SHA-256
 * 5. Cek cache (image_hash, mode) < 24 jam
 * 6. callAi (timeout 20 s, temperature 0.2, satu gambar)
 * 7. Validasi keluaran + guard bahan terlarang
 * 8. Simpan via klien sesi pengguna (RLS pemilik)
 * 9. Respons
 */

export async function POST(request: Request) {
  // 1. Autentikasi
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, code: "UNAUTHENTICATED" }, { status: 401 });
  }

  // 2. Rate limit — dua jendela (jam dan hari)
  const quota = await checkRateLimit("plant-doctor", { userId: user.id });
  if (!quota.allowed) {
    return NextResponse.json({ ok: false, code: "RATE_LIMITED" }, { status: 429 });
  }

  // 3. Validasi masukan
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: "VALIDATION_FAILED" }, { status: 400 });
  }

  const parsed = plantDoctorInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_FAILED",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { mode, imagePath, context } = parsed.data;

  // Pastikan imagePath diawali dengan <user_id>/
  if (!imagePath.startsWith(`${user.id}/`) || imagePath.includes("..")) {
    logger.warn("plant-doctor: imagePath tidak diawali user_id", {
      userId: user.id,
      imagePath: imagePath.slice(0, 60),
    });
    return NextResponse.json({ ok: false, code: "FORBIDDEN" }, { status: 403 });
  }

  // 4. Unduh gambar dari bucket plant-scans (privat) & hitung hash SHA-256
  const supabase = await createClient();

  const { data: imageData, error: downloadError } = await supabase.storage
    .from("plant-scans")
    .download(imagePath);

  if (downloadError || !imageData) {
    logger.warn("plant-doctor: gagal mengunduh gambar", {
      imagePath: imagePath.slice(0, 60),
      error: downloadError?.message,
    });
    return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
  }

  const imageBuffer = await imageData.arrayBuffer();
  const imageBytes = new Uint8Array(imageBuffer);
  const imageHash = createHash("sha256").update(imageBytes).digest("hex");

  // Tentukan MIME type dari nama file
  const ext = imagePath.split(".").pop()?.toLowerCase() ?? "jpeg";
  const mimeTypeMap: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };
  const mimeType = mimeTypeMap[ext] ?? "image/jpeg";

  // 5. Cek cache (image_hash, mode) < 24 jam
  const cachedId = await findCachedDiagnosis(imageHash, mode, user.id);
  if (cachedId) {
    logger.info("plant-doctor: cache hit", { diagnosisId: cachedId });
    return NextResponse.json({ ok: true, diagnosisId: cachedId, fromCache: true });
  }

  // 6–7. Panggil AI (tanpa GEMINI_API_KEY `callAi` gagal → DIAGNOSIS_FAILED;
  //      tidak ada diagnosis tiruan), lalu susun baris yang akan disimpan.
  const failed = (message = "Diagnosis gagal. Coba lagi atau tanyakan ke warga.") =>
    NextResponse.json({ ok: false, code: "DIAGNOSIS_FAILED", message }, { status: 503 });
  const disabledMessage =
    "Dokter Tanaman sedang tidak tersedia. Tanyakan dulu ke warga di forum.";

  const base = {
    user_id: user.id,
    mode,
    image_path: imagePath,
    image_hash: imageHash,
    context_input: (context ?? null) as Json,
    model: env.server.GEMINI_MODEL,
  };
  let insertPayload: TablesInsert<"plant_diagnoses">;

  if (mode === "disease") {
    const result = await callAi({
      feature: "plant-doctor",
      userId: user.id,
      prompt: buildDiseaseDiagnosisPrompt(context),
      images: [{ mimeType, data: imageBytes }],
      schema: plantDiseaseSchema,
      timeoutMs: 20_000,
      temperature: 0.2,
    });
    if (!result.ok) {
      logger.warn("plant-doctor: callAi gagal", { code: result.code });
      return failed(result.code === "DISABLED" ? disabledMessage : undefined);
    }
    const d = result.data;
    // DOC-05: bukan tanaman, keyakinan < 0,60, atau hasil tidak lengkap →
    // tanpa diagnosis, hanya panduan foto ulang. (Hasil "yakin" tanpa nama
    // kondisi atau tanpa tepat 3 langkah ditolak constraint database.)
    const low = !d.isPlant || d.confidence < 0.6 || !d.conditionName || !d.steps;
    if (!low && d.steps) {
      const guard = guardMaterials(d.steps);
      if (!guard.ok) {
        logger.warn("plant-doctor: guard menangkap bahan terlarang — tolak respons AI", {
          found: guard.found,
        });
        return failed();
      }
    }
    insertPayload = {
      ...base,
      confidence: d.confidence,
      low_confidence: low,
      condition_name: low ? null : d.conditionName,
      cause_summary: low ? null : d.causeSummary,
      steps: low ? null : (d.steps as unknown as Json),
      prevention: low ? null : d.prevention,
      retake_guidance: (d.retakeGuidance ?? null) as Json,
    };
  } else {
    const result = await callAi({
      feature: "harvest-quality",
      userId: user.id,
      prompt: buildHarvestQualityPrompt(context),
      images: [{ mimeType, data: imageBytes }],
      schema: harvestQualitySchema,
      timeoutMs: 20_000,
      temperature: 0.2,
    });
    if (!result.ok) {
      logger.warn("plant-doctor: callAi gagal", { code: result.code });
      return failed(result.code === "DISABLED" ? disabledMessage : undefined);
    }
    const d = result.data;
    const low = !d.isPlant || d.confidence < 0.6;
    insertPayload = {
      ...base,
      confidence: d.confidence,
      low_confidence: low,
      sellability: low ? null : d.sellability,
      shelf_life_days: low ? null : d.shelfLifeDays,
      observations: (low ? null : d.observations) as Json,
      handling_notes: (low ? null : d.handlingNotes) as Json,
    };
  }

  // 8. Simpan ke plant_diagnoses via klien sesi pengguna (RLS pemilik)
  const { data: savedDiagnosis, error: saveError } = await supabase
    .from("plant_diagnoses")
    .insert(insertPayload)
    .select("id")
    .single();

  if (saveError || !savedDiagnosis) {
    logger.error("plant-doctor: gagal menyimpan diagnosis", {
      error: saveError?.message,
    });
    return NextResponse.json(
      {
        ok: false,
        code: "DIAGNOSIS_FAILED",
        message: "Diagnosis gagal. Coba lagi atau tanyakan ke warga.",
      },
      { status: 503 },
    );
  }

  // 9. Respons
  return NextResponse.json({
    ok: true,
    diagnosisId: savedDiagnosis.id,
    fromCache: false,
  });
}
