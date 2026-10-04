import { z } from "zod";

/**
 * Mode diagnosis Plant Doctor — nilainya mengikuti enum DB.
 * SPEC.md §10.2, DATABASE.md §4.6.
 */
export const DIAGNOSIS_MODES = ["disease", "harvest_quality"] as const;
export type DiagnosisMode = (typeof DIAGNOSIS_MODES)[number];

/**
 * Skema masukan Route Handler POST /api/ai/plant-doctor.
 * SPEC.md §10.2 (Fase 9.1).
 */
export const plantDoctorInputSchema = z.object({
  mode: z.enum(["disease", "harvest_quality"]),

  /** Path di bucket plant-scans: wajib diawali <user_id>/ */
  imagePath: z.string().min(1).max(500),

  /** Konteks opsional dari penanam (DOC-04 P1). */
  context: z
    .object({
      plantType: z.string().max(100).optional(),
      plantAge: z.string().max(100).optional(),
      growingMedium: z.string().max(100).optional(),
      symptoms: z.string().max(500).optional(),
    })
    .optional(),
});

export type PlantDoctorInput = z.infer<typeof plantDoctorInputSchema>;

/**
 * Skema untuk memperbarui `marked_helpful` pada diagnosis.
 */
export const markHelpfulSchema = z.object({
  diagnosisId: z.string().uuid(),
});

/** DOC-07 — `Tanyakan ke Warga` dari hasil diagnosis. */
export const askCommunitySchema = z.object({
  diagnosisId: z.uuid(),
  title: z.string(),
  body: z.string(),
});
