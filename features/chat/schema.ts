import { z } from "zod";

import { IMAGE_MAX_BYTES } from "@/lib/config/constants";

/**
 * Skema fitur obrolan.
 *
 * Gambar dikirim sebagai data URL yang SUDAH dikompresi di klien (sisi
 * terpanjang 1600 px, JPEG 0,8 — SPEC.md §8.4). Batas panjang string sedikit
 * di atas `IMAGE_MAX_BYTES` karena base64 menambah sekitar sepertiga ukuran.
 *
 * BE: ganti dengan unggahan langsung ke Storage (bucket obrolan privat — belum
 * ada di migrasi storage) lalu kirim `attachmentPath`, bukan data URL.
 */
export const sendMessageSchema = z
  .object({
    threadId: z.uuid(),
    body: z.string().trim().max(2000, "Pesan maksimal 2.000 karakter"),
    image: z
      .string()
      .regex(/^data:image\/(jpeg|png|webp);base64,/, "Hanya gambar JPEG, PNG, atau WebP")
      .max(Math.ceil((IMAGE_MAX_BYTES * 4) / 3) + 64, "Ukuran gambar melebihi 2 MB")
      .nullable(),
  })
  .refine((value) => value.body.length > 0 || value.image !== null, {
    path: ["body"],
    message: "Tulis pesan atau lampirkan gambar terlebih dahulu",
  });
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const fetchMessagesSchema = z.object({
  threadId: z.uuid(),
  after: z.iso.datetime(),
});

export const threadIdSchema = z.object({ threadId: z.uuid() });

export const openThreadSchema = z.object({ listingId: z.string().min(1).max(64) });

export const threadFilterSchema = z.object({
  peran: z.enum(["semua", "beli", "jual"]).catch("semua"),
});
