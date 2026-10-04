import "server-only";

import { logger } from "@/lib/logger";

/**
 * Daftar bahan terlarang untuk rekomendasi Plant Doctor.
 *
 * Disimpan sebagai DATA, bukan hanya diandalkan pada prompt.
 * Prompt adalah permintaan; pemeriksaan ini adalah jaminan.
 * SPEC.md §10.2.
 */
const PROHIBITED_MATERIALS = [
  // Pestisida sintetis berlabel merah
  "klorpirifos",
  "kloropirifos",
  "deltametrin",
  "sipermetrin",
  "malation",
  "diazinon",
  "paraquat",
  "diklofos",
  "metomil",
  "karbofuran",
  "aldikarb",
  // Herbisida
  "glifosat",
  "glifosate",
  "2,4-d",
  "roundup",
  "parakuat",
  // Fungisida sistemik
  "mankozeb",
  "kaptafol",
  "benomil",
  "tembaga sulfat pekat",
  // Antibiotik
  "streptomisin",
  "tetrasiklin",
  "antibiotik",
  // Bahan berizin khusus
  "rodentisida",
  "fumigan",
  "metil bromida",
] as const;

/**
 * Periksa apakah rekomendasi AI mengandung bahan terlarang.
 *
 * @returns `{ ok: true }` bila bersih, `{ ok: false; found: string[] }` bila ada bahan terlarang.
 */
export function guardMaterials(
  steps: Array<{ action: string; materials: string[]; timing: string }> | null,
): { ok: true } | { ok: false; found: string[] } {
  if (!steps) return { ok: true };

  const found: string[] = [];

  for (const step of steps) {
    for (const material of step.materials) {
      const normalized = material.toLowerCase();
      for (const prohibited of PROHIBITED_MATERIALS) {
        if (normalized.includes(prohibited)) {
          found.push(material);
          logger.warn("guards: bahan terlarang ditemukan di rekomendasi AI", {
            material,
            prohibited,
            action: step.action.slice(0, 80),
          });
        }
      }
    }

    // Periksa juga di teks action
    const normalizedAction = step.action.toLowerCase();
    for (const prohibited of PROHIBITED_MATERIALS) {
      if (normalizedAction.includes(prohibited)) {
        if (!found.includes(prohibited)) {
          found.push(prohibited);
          logger.warn("guards: bahan terlarang ditemukan di teks langkah AI", {
            prohibited,
            action: step.action.slice(0, 80),
          });
        }
      }
    }
  }

  if (found.length > 0) {
    return { ok: false, found };
  }

  return { ok: true };
}

/**
 * Bahan terlarang di teks bebas — untuk keluaran AI tanpa daftar bahan
 * terstruktur (jawaban Forum Assistant). Mengembalikan bahan yang ditemukan.
 */
export function findProhibitedMaterials(texts: string[]): string[] {
  const haystack = texts.join(" ").toLowerCase();
  return PROHIBITED_MATERIALS.filter((material) => haystack.includes(material));
}
