import "server-only";

/**
 * Data mock untuk Plant Doctor.
 *
 * Digunakan hanya saat non-produksi tanpa GEMINI_API_KEY.
 * Di produksi TIDAK PERNAH dipakai. Setiap respons ditandai di log.
 *
 * Tiga contoh jawaban: diagnosis yakin, kualitas panen, keyakinan rendah.
 * Semua lolos skema Zod yang sama (plantDiseaseSchema / harvestQualitySchema).
 * PLAN-SATRIA.md Fase 9.5.
 */

import type { PlantDiseaseOutput, HarvestQualityOutput } from "@/lib/ai/schemas";
import { logger } from "@/lib/logger";

/** Mock diagnosis penyakit dengan keyakinan tinggi. */
export const MOCK_DISEASE_DIAGNOSIS: PlantDiseaseOutput = {
  isPlant: true,
  confidence: 0.82,
  conditionName: "Penyakit busuk daun (Phytophthora infestans)",
  causeSummary:
    "Kemungkinan disebabkan oleh jamur Phytophthora yang berkembang pada kondisi lembab. Gejala ini mengarah pada infeksi awal yang dapat menyebar bila tidak ditangani.",
  steps: [
    {
      order: 1,
      action:
        "Potong dan buang daun yang terinfeksi, lalu bakar atau kubur jauh dari area tanam.",
      materials: ["gunting kebun bersih", "kantong plastik"],
      timing: "Segera hari ini, sebelum jamur menyebar ke daun sehat",
    },
    {
      order: 2,
      action:
        "Semprotkan larutan bawang putih — haluskan 5 siung bawang putih, rendam dalam 1 liter air semalaman, saring, lalu semprotkan ke seluruh tanaman.",
      materials: ["bawang putih", "air", "botol semprot"],
      timing: "Pagi hari setelah pemangkasan, ulangi setiap 3 hari",
    },
    {
      order: 3,
      action:
        "Perbaiki sirkulasi udara dengan mengurangi kepadatan tanaman di sekitarnya. Hindari menyiram daun — siram langsung ke pangkal batang.",
      materials: [],
      timing: "Mulai sekarang hingga kondisi membaik",
    },
  ],
  prevention:
    "Pastikan jarak tanam cukup untuk sirkulasi udara. Hindari menyiram saat malam. Ganti media tanam bila sudah dipakai lebih dari satu musim.",
  retakeGuidance: null,
};

/** Mock kualitas panen dengan keyakinan sedang. */
export const MOCK_HARVEST_QUALITY: HarvestQualityOutput = {
  isPlant: true,
  confidence: 0.75,
  sellability: "layak_dengan_catatan",
  shelfLifeDays: 3,
  observations: [
    "Warna terlihat segar namun ada beberapa bagian yang mulai kusam.",
    "Ukuran seragam dan menunjukkan kematangan yang baik.",
    "Terdapat sedikit memar pada beberapa bagian yang perlu dipisahkan.",
  ],
  handlingNotes: [
    "Pisahkan bagian yang memar sebelum dikemas agar tidak mempercepat pembusukan yang lain.",
    "Simpan di tempat sejuk, hindari paparan langsung sinar matahari.",
    "Kemas dengan ventilasi agar tidak lembab dan mengurangi risiko busuk.",
  ],
};

/** Mock keyakinan rendah — tidak ada diagnosis ditampilkan. */
export const MOCK_LOW_CONFIDENCE: PlantDiseaseOutput = {
  isPlant: true,
  confidence: 0.41,
  conditionName: null,
  causeSummary: null,
  steps: null,
  prevention: null,
  retakeGuidance: [
    "Foto lebih dekat ke bagian yang menunjukkan gejala (daun, batang, atau buah yang terinfeksi).",
    "Pastikan pencahayaan cukup terang dan tidak ada bayangan menutupi area yang ingin diperiksa.",
    "Hindari foto yang buram atau bergerak — tahan kamera erat-erat sebelum mengambil gambar.",
  ],
};

/**
 * Kembalikan data mock sesuai mode dan jenis respons.
 * Selalu log bahwa ini adalah data mock.
 */
export function getMockDiagnosisResult(
  mode: "disease" | "harvest_quality",
  scenario: "success" | "harvest" | "low_confidence",
): PlantDiseaseOutput | HarvestQualityOutput {
  logger.warn("plant-doctor mock: menggunakan data mock — BUKAN panggilan AI nyata", {
    mode,
    scenario,
    env: "non-production",
  });

  if (mode === "harvest_quality") return MOCK_HARVEST_QUALITY;
  if (scenario === "low_confidence") return MOCK_LOW_CONFIDENCE;
  return MOCK_DISEASE_DIAGNOSIS;
}

import type { DiagnosisDetail, DiagnosisSummary } from "../types";

export const MOCK_DIAGNOSES: DiagnosisDetail[] = [
  {
    id: "diag-mock-1",
    mode: "disease",
    imagePath: "mock/busuk-daun.jpg",
    imageHash: "hash123",
    contextInput: {
      plantType: "Tomat",
      plantAge: "45 hari",
      growingMedium: "Tanah dalam polybag",
      symptoms: "Bercak coklat kehitaman pada daun bagian bawah, tepi daun mengering",
    },
    conditionName: "Penyakit busuk daun (Phytophthora infestans)",
    confidence: 0.82,
    causeSummary:
      "Kemungkinan disebabkan oleh jamur Phytophthora yang berkembang pada kondisi lembab. Gejala ini mengarah pada infeksi awal yang dapat menyebar bila tidak ditangani.",
    steps: [
      {
        order: 1,
        action:
          "Potong dan buang daun yang terinfeksi, lalu bakar atau kubur jauh dari area tanam.",
        materials: ["gunting kebun bersih", "kantong plastik"],
        timing: "Segera hari ini, sebelum jamur menyebar ke daun sehat",
      },
      {
        order: 2,
        action:
          "Semprotkan larutan bawang putih — haluskan 5 siung bawang putih, rendam dalam 1 liter air semalaman, saring, lalu semprotkan ke seluruh tanaman.",
        materials: ["bawang putih", "air", "botol semprot"],
        timing: "Pagi hari setelah pemangkasan, ulangi setiap 3 hari",
      },
      {
        order: 3,
        action:
          "Perbaiki sirkulasi udara dengan mengurangi kepadatan tanaman di sekitarnya. Hindari menyiram daun — siram langsung ke pangkal batang.",
        materials: [],
        timing: "Mulai sekarang hingga kondisi membaik",
      },
    ],
    prevention:
      "Pastikan jarak tanam cukup untuk sirkulasi udara. Hindari menyiram saat malam. Ganti media tanam bila sudah dipakai lebih dari satu musim.",
    sellability: null,
    shelfLifeDays: null,
    observations: null,
    handlingNotes: null,
    lowConfidence: false,
    retakeGuidance: null,
    model: "mock",
    markedHelpful: false,
    createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
  },
  {
    id: "diag-mock-2",
    mode: "harvest_quality",
    imagePath: "mock/cabai-panen.jpg",
    imageHash: "hash456",
    contextInput: {
      plantType: "Cabai Rawit Merah",
      symptoms: "Baru dipetik kemarin sore",
    },
    conditionName: "Kualitas Panen Cabai Rawit",
    confidence: 0.75,
    causeSummary: null,
    steps: null,
    prevention: null,
    sellability: "layak_dengan_catatan",
    shelfLifeDays: 3,
    observations: [
      "Warna terlihat segar namun ada beberapa bagian yang mulai kusam.",
      "Ukuran seragam dan menunjukkan kematangan yang baik.",
      "Terdapat sedikit memar pada beberapa bagian yang perlu dipisahkan.",
    ],
    handlingNotes: [
      "Pisahkan bagian yang memar sebelum dikemas agar tidak mempercepat pembusukan yang lain.",
      "Simpan di tempat sejuk, hindari paparan langsung sinar matahari.",
      "Kemas dengan ventilasi agar tidak lembab dan mengurangi risiko busuk.",
    ],
    lowConfidence: false,
    retakeGuidance: null,
    model: "mock",
    markedHelpful: true,
    createdAt: new Date(Date.now() - 86400 * 1000).toISOString(),
  },
  {
    id: "diag-mock-3",
    mode: "disease",
    imagePath: "mock/buram.jpg",
    imageHash: "hash789",
    contextInput: null,
    conditionName: null,
    confidence: 0.41,
    causeSummary: null,
    steps: null,
    prevention: null,
    sellability: null,
    shelfLifeDays: null,
    observations: null,
    handlingNotes: null,
    lowConfidence: true,
    retakeGuidance: [
      "Foto lebih dekat ke bagian yang menunjukkan gejala (daun, batang, atau buah yang terinfeksi).",
      "Pastikan pencahayaan cukup terang dan tidak ada bayangan menutupi area yang ingin diperiksa.",
      "Hindari foto yang buram atau bergerak — tahan kamera erat-erat sebelum mengambil gambar.",
    ],
    model: "mock",
    markedHelpful: false,
    createdAt: new Date(Date.now() - 172800 * 1000).toISOString(),
  },
];

export function getMockDiagnoses(): DiagnosisSummary[] {
  return MOCK_DIAGNOSES.map((d) => ({
    id: d.id,
    mode: d.mode,
    imagePath: d.imagePath,
    conditionName: d.conditionName,
    confidence: d.confidence,
    lowConfidence: d.lowConfidence,
    createdAt: d.createdAt,
  }));
}

export function getMockDiagnosisDetail(id: string): DiagnosisDetail | null {
  const found = MOCK_DIAGNOSES.find((d) => d.id === id);
  return found ?? null;
}
