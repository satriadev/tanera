import { z } from "zod";

/**
 * Skema komposer barter — MKT-09 sampai MKT-12.
 *
 * Klien hanya mengirim PILIHAN (barang, kuantitas, penyeimbang). Nilai acuan,
 * total, selisih, dan putusan dihitung ulang di server.
 */

const offerItem = z.object({
  inventoryItemId: z.uuid(),
  quantity: z.number().positive("Jumlah harus lebih dari nol"),
});

export const barterSelectionSchema = z.object({
  // Bukan z.uuid(): katalog tiruan memakai ID seperti `lst-01-cabai-rawit`.
  listingId: z.string().min(1).max(64),
  requestedQuantity: z
    .number({ error: "Masukkan jumlah yang Anda minta" })
    .positive("Jumlah yang diminta harus lebih dari nol"),
  items: z.array(offerItem).min(1, "Pilih minimal satu barang dari inventaris Anda"),
});

export const submitBarterOfferSchema = barterSelectionSchema.extend({
  balance: z
    .object({
      amount: z.number().int("Nominal dalam rupiah utuh").positive(),
      payer: z.enum(["buyer", "supplier"]),
    })
    .nullable(),
  /** BR-05: dicatat bila putusan `Tidak seimbang` tetap diajukan. */
  warningAcknowledged: z.boolean(),
  message: z.string().trim().max(500, "Pesan pembuka maksimal 500 karakter"),
});

export type BarterSelection = z.infer<typeof barterSelectionSchema>;
export type SubmitBarterOfferInput = z.infer<typeof submitBarterOfferSchema>;
