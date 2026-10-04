import { z } from "zod";

/**
 * Skema form autentikasi. Dipakai di dua tempat: validasi form di klien
 * (lewat `@hookform/resolvers/zod`) dan validasi ulang di server.
 *
 * Pesan error ditulis Bahasa Indonesia dan menjelaskan cara memperbaiki —
 * bukan `Tidak valid` (SPEC.md §7.6).
 */

const email = z
  .string()
  .min(1, "Masukkan alamat email Anda")
  .email("Format email belum benar, contoh: nama@email.com");

const password = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Masukkan kata sandi Anda"),
});

export const signUpSchema = z
  .object({
    email,
    password,
    passwordConfirmation: z.string().min(1, "Ulangi kata sandi Anda"),
    // `boolean` + refine, bukan `literal(true)`: tipenya tetap `boolean`
    // sehingga nilai awal `false` di form tidak butuh pemaksaan tipe.
    acceptTerms: z
      .boolean()
      .refine((value) => value, "Setujui ketentuan layanan untuk melanjutkan"),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "Kata sandi dan ulangannya belum sama",
  });

export const forgotPasswordSchema = z.object({ email });

export const updatePasswordSchema = z
  .object({
    password,
    passwordConfirmation: z.string().min(1, "Ulangi kata sandi baru Anda"),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "Kata sandi dan ulangannya belum sama",
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
