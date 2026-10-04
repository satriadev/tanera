import { z } from "zod";

import {
  IMAGE_MAX_BYTES,
  IMAGE_ALLOWED_TYPES,
  LISTING_MAX_IMAGES,
  LISTING_TITLE_MIN,
  LISTING_TITLE_MAX,
  LISTING_DESCRIPTION_MAX,
  LISTING_UNITS,
} from "@/lib/config/constants";

/**
 * Skema Zod untuk form listing.
 *
 * Aturan lintas-field sesuai constraint DB:
 *   · harga wajib bila bisa dijual (trade_mode ≠ barter)
 *   · nilai acuan wajib bila bisa dibarter (trade_mode ≠ sell)
 *   · uang dalam bilangan bulat rupiah
 */
export const listingFormSchema = z
  .object({
    title: z
      .string()
      .min(LISTING_TITLE_MIN, `Judul minimal ${LISTING_TITLE_MIN} karakter`)
      .max(LISTING_TITLE_MAX, `Judul maksimal ${LISTING_TITLE_MAX} karakter`),
    description: z
      .string()
      .max(
        LISTING_DESCRIPTION_MAX,
        `Deskripsi maksimal ${LISTING_DESCRIPTION_MAX} karakter`,
      )
      .optional(),
    categoryId: z.string().uuid("Kategori tidak valid"),
    unit: z.enum(LISTING_UNITS, { error: "Satuan tidak valid" }),
    quantityAvailable: z
      .number({ error: "Kuantitas harus berupa angka" })
      .positive("Kuantitas harus lebih dari nol")
      .max(999999, "Kuantitas terlalu besar"),
    tradeMode: z.enum(["sell", "barter", "both"] as const, {
      error: "Tipe transaksi tidak valid",
    }),
    pricePerUnit: z
      .number({ error: "Harga harus berupa angka" })
      .int("Harga harus bilangan bulat rupiah")
      .positive("Harga harus lebih dari nol")
      .optional()
      .nullable(),
    barterReferenceValue: z
      .number({ error: "Nilai acuan harus berupa angka" })
      .int("Nilai acuan harus bilangan bulat rupiah")
      .positive("Nilai acuan harus lebih dari nol")
      .optional()
      .nullable(),
    // Opsional: field tanggal kosong mengirim "" — bukan galat.
    harvestDate: z
      .union([
        z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}$/,
            "Tanggal panen tidak valid. Pilih dari kalender.",
          ),
        z.literal(""),
      ])
      .optional()
      .nullable(),
    /** Path di storage — sudah diunggah sebelum submit form */
    imagePaths: z
      .array(z.string())
      .min(1, "Minimal satu foto diperlukan")
      .max(LISTING_MAX_IMAGES, `Maksimal ${LISTING_MAX_IMAGES} foto per listing`),
  })
  .superRefine((data, ctx) => {
    // Harga wajib bila bisa dijual
    if (data.tradeMode !== "barter" && !data.pricePerUnit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Harga per satuan wajib diisi untuk listing yang dijual. Masukkan harga dalam rupiah.",
        path: ["pricePerUnit"],
      });
    }
    // Nilai acuan wajib bila bisa dibarter
    if (data.tradeMode !== "sell" && !data.barterReferenceValue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Nilai acuan internal wajib diisi untuk listing yang dibarter. Nilai ini tidak ditampilkan publik — hanya dipakai perhitungan Fair-Trade Arbiter.",
        path: ["barterReferenceValue"],
      });
    }
  });

export type ListingFormInput = z.infer<typeof listingFormSchema>;

/** Validasi file gambar sebelum diunggah (dipakai di hook upload) */
export const imageFileSchema = z
  .instanceof(File)
  .refine(
    (f) => IMAGE_ALLOWED_TYPES.includes(f.type as (typeof IMAGE_ALLOWED_TYPES)[number]),
    "Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.",
  )
  .refine(
    (f) => f.size <= IMAGE_MAX_BYTES,
    "Ukuran berkas melebihi 2 MB. Coba foto dengan resolusi lebih kecil.",
  );

/** MKT-15 — pemeriksaan foto listing oleh AI (opsional, non-blokir). */
export const checkListingPhotoSchema = z.object({
  imagePath: z.string().min(1).max(500),
  title: z.string().trim().max(120),
  categoryId: z.uuid().nullable(),
  description: z.string().max(2000),
});
