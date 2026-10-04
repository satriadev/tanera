import type { DiagnosisMode } from "./schema";

/**
 * Tipe domain untuk fitur plant-doctor.
 *
 * Diturunkan dari kolom `plant_diagnoses` di DATABASE.md §4.6 dan
 * SPEC.md §8.2.
 */

export type DiagnosisStep = {
  order: number;
  action: string;
  materials: string[];
  timing: string;
};

/**
 * Ringkasan diagnosis untuk daftar riwayat.
 */
export type DiagnosisSummary = {
  id: string;
  mode: DiagnosisMode;
  imagePath: string;
  conditionName: string | null;
  confidence: number;
  lowConfidence: boolean;
  createdAt: string;
};

/**
 * Diagnosis lengkap untuk halaman detail.
 */
export type DiagnosisDetail = {
  id: string;
  mode: DiagnosisMode;
  imagePath: string;
  /** URL bertanda tangan 1 jam — bucket `plant-scans` privat (SPEC.md §9.8). */
  imageUrl: string | null;
  imageHash: string;
  contextInput: {
    plantType?: string;
    plantAge?: string;
    growingMedium?: string;
    symptoms?: string;
  } | null;
  conditionName: string | null;
  confidence: number;
  causeSummary: string | null;
  steps: DiagnosisStep[] | null; // tepat 3 atau null
  prevention: string | null;
  sellability: "layak_jual" | "layak_dengan_catatan" | "tidak_disarankan" | null;
  shelfLifeDays: number | null;
  observations?: string[] | null;
  handlingNotes?: string[] | null;
  lowConfidence: boolean;
  retakeGuidance: string[] | null;
  model: string;
  markedHelpful: boolean;
  createdAt: string;
};
