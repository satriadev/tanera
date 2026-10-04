import { z } from "zod";

import { DELIVERY_LOCATION_MAX_ACCURACY_M } from "@/lib/config/constants";

/**
 * Skema fitur pengantaran — LOG-02, LOG-03, LOG-08.
 *
 * `received` sengaja TIDAK ada di `toStatus`: penerimaan hanya lewat
 * `confirmReceipt` oleh penerima (LOG-02), bukan dimajukan pengirim.
 */
/**
 * Lokasi dari perangkat pengantar (LOG-10). Presisi saat dikirim, di-snap
 * grid ±300 m sebelum disimpan — tidak pernah tersimpan apa adanya.
 */
export const reportedLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z
    .number()
    .min(0)
    .max(
      DELIVERY_LOCATION_MAX_ACCURACY_M,
      "Lokasi terlalu tidak tepat. Coba ambil ulang di tempat terbuka.",
    ),
});

const noteSchema = z.string().trim().max(200, "Catatan maksimal 200 karakter");

export const advanceDeliverySchema = z.object({
  deliveryId: z.uuid(),
  toStatus: z.enum(["preparing", "in_transit", "arrived"]),
  note: noteSchema,
  /** Opsional di setiap tahap — pengantar boleh tidak membagikan lokasi. */
  location: reportedLocationSchema.nullable(),
});
export type AdvanceDeliveryInput = z.infer<typeof advanceDeliverySchema>;

export const recordDeliveryLocationSchema = z.object({
  deliveryId: z.uuid(),
  note: noteSchema,
  location: reportedLocationSchema,
});

export const confirmReceiptSchema = z.object({
  transactionId: z.uuid(),
  /** Penerima menyatakan sudah memeriksa barang. */
  inspected: z
    .boolean()
    .refine((value) => value, "Centang setelah Anda memeriksa barang"),
});

export const markAdviceShownSchema = z.object({ adviceId: z.uuid() });
