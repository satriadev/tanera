import { z } from "zod";

export const onboardingSchema = z.object({
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter"),
  username: z
    .string()
    .min(3, "Username minimal 3 karakter")
    .regex(/^[a-zA-Z0-9_]+$/, "Username hanya boleh huruf, angka, dan underscore"),
  lat: z.number({ required_error: "Titik lokasi wajib diisi" }),
  lng: z.number({ required_error: "Titik lokasi wajib diisi" }),
  address: z.string().min(5, "Alamat wajib diisi minimal 5 karakter"),
  radiusKm: z.number().min(1, "Radius minimal 1 km").max(25, "Radius maksimal 25 km"),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
