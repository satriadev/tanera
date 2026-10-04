import { z } from "zod";

/**
 * Ulasan — BR-11. Dua skor 1–5 yang masuk komponen Trust Score berbeda:
 * kejujuran transaksi (`honesty`) dan kualitas barang (`quality`).
 */

const rating = z
  .number({ error: "Pilih nilai 1 sampai 5" })
  .int()
  .min(1, "Pilih nilai 1 sampai 5")
  .max(5, "Pilih nilai 1 sampai 5");

export const createReviewSchema = z.object({
  transactionId: z.uuid(),
  honestyRating: rating,
  qualityRating: rating,
  body: z.string().trim().max(1000, "Ulasan maksimal 1.000 karakter"),
  /** Hanya ditanyakan bila transaksi memakai Saran Logistik. */
  aiAdviceHelpful: z.boolean().nullable(),
  /** Ulasan tidak dapat diubah atau dihapus — pengguna wajib menyatakan paham. */
  acknowledgeFinal: z
    .boolean()
    .refine((value) => value, "Centang pernyataan ini untuk mengirim ulasan"),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
