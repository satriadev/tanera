import { z } from "zod";

/**
 * Skema Zod untuk setiap keluaran AI di Tanera.
 *
 * Setiap pemanggilan AI punya skema di sini dan divalidasi.
 * Gagal validasi = kegagalan panggilan, bukan data yang ditambal.
 * SPEC.md §10.1 poin 2.
 *
 * Koordinasikan dengan Juli sebelum menambah skema baru.
 */

/* --- Plant Doctor -------------------------------------------------------- */

/**
 * Keluaran diagnosis penyakit tanaman.
 * SPEC.md §10.2.
 */
export const plantDiseaseSchema = z.object({
  isPlant: z.boolean(),
  confidence: z.number().min(0).max(1),
  conditionName: z.string().min(3).max(80).nullable(),
  causeSummary: z.string().min(20).max(400).nullable(),
  steps: z
    .array(
      z.object({
        order: z.number().int().min(1).max(3),
        action: z.string().min(10).max(200),
        materials: z.array(z.string()).max(4),
        timing: z.string().min(3).max(60),
      }),
    )
    .length(3)
    .nullable(), // tepat 3, atau null bila tak yakin
  prevention: z.string().max(300).nullable(),
  retakeGuidance: z.array(z.string().max(120)).max(3).nullable(),
});

export type PlantDiseaseOutput = z.infer<typeof plantDiseaseSchema>;

/**
 * Keluaran penilaian kualitas panen.
 * SPEC.md §10.2.
 */
export const harvestQualitySchema = z.object({
  isPlant: z.boolean(),
  confidence: z.number().min(0).max(1),
  sellability: z
    .enum(["layak_jual", "layak_dengan_catatan", "tidak_disarankan"])
    .nullable(),
  shelfLifeDays: z.number().int().min(0).max(60).nullable(),
  observations: z.array(z.string().max(160)).max(4),
  handlingNotes: z.array(z.string().max(160)).max(3),
});

export type HarvestQualityOutput = z.infer<typeof harvestQualitySchema>;

/* --- Fair-Trade Arbiter -------------------------------------------------- */

export const barterArbiterSchema = z.object({
  explanation: z.string().min(30).max(400),
  recommendation: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("adjust_quantity"),
      side: z.enum(["offered", "requested"]),
      itemRef: z.string(),
      toQuantity: z.number().positive(),
      reason: z.string().max(200),
    }),
    z.object({
      kind: z.literal("add_item"),
      suggestedCategory: z.string().max(60),
      approximateValue: z.number().int().nonnegative(),
      reason: z.string().max(200),
    }),
    z.object({
      kind: z.literal("balance_payment"),
      amount: z.number().int().positive(),
      payer: z.enum(["buyer", "supplier"]),
      reason: z.string().max(200),
    }),
    z.object({ kind: z.literal("none"), reason: z.string().max(200) }),
  ]),
  pairingNote: z.string().max(200).nullable(),
});

export type BarterArbiterOutput = z.infer<typeof barterArbiterSchema>;

/* --- Logistics Advice ---------------------------------------------------- */

export const logisticsAdviceSchema = z.object({
  severity: z.enum(["none", "caution", "high"]),
  summary: z.string().min(20).max(200),
  tips: z
    .array(
      z.object({
        action: z.string().min(10).max(160),
        reason: z.string().max(120),
      }),
    )
    .min(1)
    .max(3),
});

export type LogisticsAdviceOutput = z.infer<typeof logisticsAdviceSchema>;

/* --- Forum Assistant ----------------------------------------------------- */

export const forumAssistantSchema = z.object({
  canAnswer: z.boolean(),
  answer: z.string().min(50).max(1200).nullable(),
  steps: z.array(z.string().min(10).max(200)).max(4).nullable(),
  clarifyingQuestions: z.array(z.string().max(140)).max(3).nullable(),
});

export type ForumAssistantOutput = z.infer<typeof forumAssistantSchema>;

/* --- Listing Quality (P2) ----------------------------------------------- */

export const listingQualitySchema = z.object({
  photoUsable: z.boolean(),
  photoNotes: z.array(z.string().max(120)).max(2),
  observations: z.array(z.string().max(140)).min(1).max(5),
  suggestedDescription: z.string().max(400).nullable(),
});

export type ListingQualityOutput = z.infer<typeof listingQualitySchema>;
