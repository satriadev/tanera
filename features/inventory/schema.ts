import { z } from "zod";

import {
  IMAGE_MAX_BYTES,
  IMAGE_ALLOWED_TYPES,
  LISTING_UNITS,
} from "@/lib/config/constants";

/**
 * Skema Zod untuk form tambah/ubah item inventaris.
 */
export const inventoryFormSchema = z.object({
  name: z
    .string()
    .min(2, "Nama barang minimal 2 karakter")
    .max(80, "Nama barang maksimal 80 karakter"),
  categoryId: z.string().uuid("Kategori tidak valid"),
  unit: z.enum(LISTING_UNITS, { error: "Satuan tidak valid" }),
  quantity: z
    .number({ error: "Kuantitas harus berupa angka" })
    .positive("Kuantitas harus lebih dari nol")
    .max(999999, "Kuantitas terlalu besar"),
  referenceValuePerUnit: z
    .number({ error: "Nilai acuan harus berupa angka" })
    .int("Nilai acuan harus bilangan bulat rupiah")
    .positive("Nilai acuan harus lebih dari nol"),
  note: z.string().max(500, "Catatan maksimal 500 karakter").optional().nullable(),
  /** Path di storage — sudah diunggah sebelum submit */
  imagePath: z.string().optional().nullable(),
});

export type InventoryFormInput = z.infer<typeof inventoryFormSchema>;

/** Validasi file gambar inventaris */
export const inventoryImageSchema = z
  .instanceof(File)
  .refine(
    (f) => IMAGE_ALLOWED_TYPES.includes(f.type as (typeof IMAGE_ALLOWED_TYPES)[number]),
    "Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.",
  )
  .refine((f) => f.size <= IMAGE_MAX_BYTES, "Ukuran berkas melebihi 2 MB.");
