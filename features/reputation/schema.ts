import { z } from "zod";

export const createReviewSchema = z.object({
  transactionId: z.string().uuid("ID transaksi tidak valid"),
  honestyRating: z.number().int().min(1, "Pilih skor 1–5").max(5, "Pilih skor 1–5"),
  qualityRating: z.number().int().min(1, "Pilih skor 1–5").max(5, "Pilih skor 1–5"),
  body: z.string().max(1000, "Ulasan maksimal 1000 karakter").optional().nullable(),
  aiAdviceHelpful: z.boolean().optional().nullable(),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
