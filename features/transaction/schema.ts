import { z } from "zod";

/**
 * Skema masukan fitur transaksi. Dipakai di klien (pesan error di dekat
 * field) dan divalidasi ulang di Server Action — kepercayaan datang dari
 * Zod, bukan dari TypeScript.
 */

export const cancelTransactionSchema = z.object({
  transactionId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(10, "Tulis alasan minimal 10 karakter agar mitra Anda memahami")
    .max(300, "Alasan maksimal 300 karakter"),
});
export type CancelTransactionInput = z.infer<typeof cancelTransactionSchema>;

export const startPurchaseSchema = z.object({
  // Bukan z.uuid(): katalog tiruan memakai ID seperti `lst-01-cabai-rawit`.
  listingId: z.string().min(1).max(64),
  quantity: z
    .number({ error: "Masukkan jumlah yang ingin dibeli" })
    .positive("Jumlah harus lebih dari nol")
    .max(10_000, "Jumlah terlalu besar"),
});
export type StartPurchaseInput = z.infer<typeof startPurchaseSchema>;

/** Filter daftar transaksi dari query string — nilai tak dikenal jatuh ke bawaan. */
export const transactionListFilterSchema = z.object({
  tab: z
    .enum(["perlu-tindakan", "berjalan", "selesai", "dibatalkan"])
    .catch("perlu-tindakan"),
  peran: z.enum(["semua", "beli", "jual"]).catch("semua"),
  jenis: z.enum(["semua", "jual-beli", "barter"]).catch("semua"),
});
