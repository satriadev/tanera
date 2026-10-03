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
  const [hourlyCheck, dailyCheck] = await Promise.all([
    checkRateLimit("plant-doctor", user.id, "hourly"),
    checkRateLimit("plant-doctor", user.id, "daily"),
  ]);

  if (!hourlyCheck.allowed || !dailyCheck.allowed) {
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
  if (!imagePath.startsWith(`${user.id}/`)) {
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

  // 6. Panggil AI (atau mock bila non-produksi tanpa API key)
  const isApiKeyAvailable = Boolean(env.server.GEMINI_API_KEY);

  let diagnosisData: Record<string, unknown>;
  let modelName: string;

  if (!isApiKeyAvailable && !env.isProduction) {
    // Mode mock — non-produksi tanpa API key
    const { getMockDiagnosisResult } =
      await import("@/features/plant-doctor/server/mock");
    const mockResult = getMockDiagnosisResult(mode, "success");
    diagnosisData = mockResult as Record<string, unknown>;
    modelName = "mock";
  } else {
    // Mode AI nyata
    const result =
      mode === "disease"
        ? await callAi({
            feature: "plant-doctor",
            userId: user.id,
            prompt: buildDiseaseDiagnosisPrompt(context),
            images: [{ mimeType, data: imageBytes }],
            schema: plantDiseaseSchema,
            timeoutMs: 20_000,
            temperature: 0.2,
          })
        : await callAi({
            feature: "harvest-quality",
            userId: user.id,
            prompt: buildHarvestQualityPrompt(context),
            images: [{ mimeType, data: imageBytes }],
            schema: harvestQualitySchema,
            timeoutMs: 20_000,
            temperature: 0.2,
          });

    if (!result.ok) {
      // Degradasi sesuai SPEC.md §9.10 — tidak ada hasil separuh
      logger.warn("plant-doctor: callAi gagal", { code: result.code });
      return NextResponse.json(
        {
          ok: false,
          code: result.code === "RATE_LIMITED" ? "RATE_LIMITED" : "DIAGNOSIS_FAILED",
          message:
            result.code === "RATE_LIMITED"
              ? "Terlalu banyak permintaan. Coba lagi beberapa saat lagi."
              : "Diagnosis gagal. Coba lagi atau tanyakan ke warga.",
        },
        { status: result.code === "RATE_LIMITED" ? 429 : 503 },
      );
    }

    diagnosisData = result.data as Record<string, unknown>;
    modelName = env.server.GEMINI_MODEL;
  }

  // 7. Pasca-pemrosesan dan guard bahan terlarang
  const isLowConfidence =
    !diagnosisData.isPlant || (diagnosisData.confidence as number) < 0.6;

  // Guard bahan terlarang (hanya untuk mode disease dengan steps)
  if (mode === "disease" && !isLowConfidence && diagnosisData.steps) {
    const guardResult = guardMaterials(
      diagnosisData.steps as Array<{
        action: string;
        materials: string[];
        timing: string;
      }>,
    );

    if (!guardResult.ok) {
      logger.warn("plant-doctor: guard menangkap bahan terlarang — tolak respons AI", {
        found: guardResult.found,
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
  }

  // 8. Simpan ke plant_diagnoses via klien sesi pengguna (RLS pemilik)
  const insertPayload: Record<string, unknown> = {
    user_id: user.id,
    mode,
    image_path: imagePath,
    image_hash: imageHash,
    context_input: context ?? null,
    model: modelName,
    confidence: diagnosisData.confidence,
    low_confidence: isLowConfidence,
  };

  if (mode === "disease") {
    insertPayload.condition_name = isLowConfidence ? null : diagnosisData.conditionName;
    insertPayload.cause_summary = isLowConfidence ? null : diagnosisData.causeSummary;
    insertPayload.steps = isLowConfidence ? null : diagnosisData.steps;
    insertPayload.prevention = isLowConfidence ? null : diagnosisData.prevention;
    insertPayload.retake_guidance = diagnosisData.retakeGuidance ?? null;
  } else {
    insertPayload.sellability = isLowConfidence ? null : diagnosisData.sellability;
    insertPayload.shelf_life_days = isLowConfidence ? null : diagnosisData.shelfLifeDays;
    insertPayload.observations = isLowConfidence ? null : diagnosisData.observations;
    insertPayload.handling_notes = isLowConfidence ? null : diagnosisData.handlingNotes;
  }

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
