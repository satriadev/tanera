import { z } from "zod";

import { DELIVERY_METHODS } from "@/types/domain";

import { toScheduledIso } from "./utils";

/**
 * Skema fitur kesepakatan.
 *
 * Dua kelompok:
 *   · `*TermsSchema`  — bentuk `agreements.terms` (jsonb). Dipakai mapper untuk
 *                       membaca baris; isi yang tidak cocok adalah bug data.
 *   · `*FormSchema`   — masukan pengguna dari komposer. Server menghitung
 *                       ulang total dan nilai dari data transaksi; angka dari
 *                       klien tidak pernah disimpan apa adanya (BR-06).
 */

/* --- agreements.terms ----------------------------------------------------- */

export const saleTermsSchema = z.object({
  itemName: z.string().default("Barang"),
  quantity: z.number().positive(),
  unit: z.string(),
  unitPrice: z.number().int().nonnegative(),
  totalAmount: z.number().int().nonnegative(),
  serviceFee: z.number().int().nonnegative(),
});

export const termsItemSchema = z.object({
  name: z.string(),
  quantity: z.number().positive(),
  unit: z.string(),
  /** Nilai baris (kuantitas × nilai acuan), rupiah utuh. */
  value: z.number().int().nonnegative(),
  /**
   * Item inventaris penawar (sisi pembeli barter). Dibaca
   * `apply_completed_stock()` untuk mengurangi inventaris saat barter
   * selesai. Opsional: kesepakatan lama tidak memuatnya.
   */
  inventoryItemId: z.string().uuid().optional(),
});

export const barterTermsSchema = z.object({
  supplierSide: z.array(termsItemSchema).min(1),
  buyerSide: z.array(termsItemSchema).min(1),
  balancePayment: z
    .object({ amount: z.number().int().positive(), payerId: z.string() })
    .nullable(),
});

export type SaleTerms = z.infer<typeof saleTermsSchema>;
export type BarterTerms = z.infer<typeof barterTermsSchema>;
export type TermsItem = z.infer<typeof termsItemSchema>;

/* --- Komposer ------------------------------------------------------------- */

const quantity = z
  .number({ error: "Masukkan jumlah" })
  .positive("Jumlah harus lebih dari nol")
  .max(10_000, "Jumlah terlalu besar");

export const agreementFormSchema = z
  .object({
    transactionId: z.uuid(),
    /** Terisi saat merevisi — DEAL-05. */
    baseAgreementId: z.uuid().nullable(),
    deliveryMethod: z.enum(DELIVERY_METHODS, { error: "Pilih cara pengantaran" }),
    scheduledDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal pengantaran atau pengambilan"),
    scheduledTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "Pilih jam pengantaran atau pengambilan"),
    note: z.string().trim().max(300, "Catatan maksimal 300 karakter"),
    sale: z
      .object({
        quantity,
        unitPrice: z
          .number({ error: "Masukkan harga per satuan" })
          .int("Harga dalam rupiah utuh, tanpa desimal")
          .min(500, "Harga minimal Rp 500 per satuan"),
      })
      .nullable(),
    barter: z
      .object({
        supplierQuantity: quantity,
        buyerItems: z
          .array(
            z.object({
              key: z.string(),
              quantity: z.number().min(0, "Jumlah tidak boleh negatif"),
            }),
          )
          .min(1),
        balanceAmount: z
          .number({ error: "Masukkan nominal, atau 0 bila tanpa uang penyeimbang" })
          .int("Nominal dalam rupiah utuh")
          .min(0, "Nominal tidak boleh negatif"),
        balancePayer: z.enum(["buyer", "supplier"]),
        /** BR-05: putusan `Tidak seimbang` boleh disepakati setelah dikonfirmasi. */
        warningAcknowledged: z.boolean(),
      })
      .nullable(),
  })
  .superRefine((value, ctx) => {
    const iso = toScheduledIso(value.scheduledDate, value.scheduledTime);
    if (!iso) return;
    const at = new Date(iso);
    // Jadwal di masa lalu hampir pasti salah ketik; beri kelonggaran 1 jam.
    if (at.getTime() < Date.now() - 60 * 60 * 1000) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledDate"],
        message: "Jadwal sudah lewat. Pilih tanggal hari ini atau setelahnya",
      });
    }
    if (value.barter && value.barter.buyerItems.every((item) => item.quantity <= 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["barter", "buyerItems"],
        message: "Minimal satu barang dari penawar harus lebih dari nol",
      });
    }
  });

export type AgreementFormInput = z.infer<typeof agreementFormSchema>;

export const signAgreementSchema = z.object({
  agreementId: z.uuid(),
  /** Pengguna menyatakan sudah membaca isi versi ini. */
  confirmRead: z
    .boolean()
    .refine((value) => value, "Centang pernyataan ini sebelum menekan ACC"),
});
export type SignAgreementInput = z.infer<typeof signAgreementSchema>;
