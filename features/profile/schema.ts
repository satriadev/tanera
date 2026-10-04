import { z } from "zod";

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(70, "Nama lengkap maksimal 70 karakter"),
  bio: z
    .string()
    .trim()
    .max(300, "Bio maksimal 300 karakter")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .regex(
      /^(\+62|62|0)[0-9]{8,15}$/,
      "Format nomor telepon tidak valid (contoh: 08123456789)",
    )
    .optional()
    .or(z.literal("")),
  interestedCategories: z.array(z.string()),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateLocationSchema = z.object({
  lat: z.number().min(-90).max(90, "Koordinat latitude tidak valid"),
  lng: z.number().min(-180).max(180, "Koordinat longitude tidak valid"),
  /**
   * Label area publik (AUTH-05): satu-satunya keterangan lokasi yang dilihat
   * orang lain, mis. "Cicaheum, Bandung". Bukan alamat.
   */
  areaLabel: z
    .string()
    .trim()
    .min(3, "Tulis nama kelurahan atau area, minimal 3 karakter")
    .max(60, "Nama area maksimal 60 karakter")
    .regex(/^[^0-9]*$/, "Tulis nama area saja, tanpa nomor rumah atau RT/RW"),
  address: z
    .string()
    .trim()
    .min(5, "Alamat lengkap wajib diisi minimal 5 karakter")
    .max(500, "Alamat maksimal 500 karakter"),
  radiusKm: z
    .number()
    .min(1, "Radius jelajah minimal 1 km")
    .max(25, "Radius jelajah maksimal 25 km"),
});

export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;

/** AUTH-10 — blokir / buka blokir pengguna lain. */
export const blockUserSchema = z.object({
  userId: z.uuid(),
});
