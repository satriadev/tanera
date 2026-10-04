"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth/guards";
import { clientEnv } from "@/lib/config/env";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import {
  forgotPasswordSchema,
  loginSchema,
  signUpSchema,
  updatePasswordSchema,
} from "../schema";
import { authErrorCode, safeNextPath } from "../utils";

/**
 * Server Action autentikasi — AUTH-01, AUTH-02, AUTH-03.
 *
 * Semua pemanggilan Supabase Auth lewat sini, bukan dari komponen: klien
 * server (`lib/supabase/server.ts`) menulis cookie sesi, sehingga proxy dan
 * Server Component langsung melihat sesi yang sama tanpa sinkronisasi.
 *
 * Tahap 1 (autentikasi) sengaja tidak ada pada aksi yang justru MEMBUAT
 * sesi; aksi yang membutuhkan sesi (`updatePassword`, `signOut`) tetap
 * memanggil `requireUser`.
 *
 * Pesan error Supabase tidak pernah diteruskan mentah — `authErrorCode`
 * memetakannya ke kode `AUTH_*` di `lib/errors.ts`.
 */

/** URL absolut untuk tautan di email dan pengalihan OAuth. */
function siteUrl(path: string, params: Record<string, string> = {}): string {
  const url = new URL(path, clientEnv.NEXT_PUBLIC_SITE_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}

function validationError(error: z.ZodError) {
  return err<never>("VALIDATION_FAILED", z.flattenError(error).fieldErrors);
}

/* --- Masuk dengan email ------------------------------------------------- */

const signInInputSchema = loginSchema.and(z.object({ next: z.string().nullish() }));

export async function signIn(
  input: unknown,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signInInputSchema.safeParse(input); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    // 4
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return err(authErrorCode(error));

  revalidatePath("/", "layout"); // 5
  return ok({ redirectTo: safeNextPath(parsed.data.next) });
}

/* --- Daftar ------------------------------------------------------------- */

/**
 * Bila "Confirm email" menyala di Supabase, belum ada sesi sampai tautan
 * verifikasi dibuka → pengguna diarahkan ke `/auth/daftar/berhasil`. Bila
 * mati, sesi langsung ada → lanjut ke onboarding.
 *
 * Email yang sudah terdaftar TIDAK dibedakan dari pendaftaran baru ketika
 * konfirmasi email menyala (Supabase menyamarkannya), supaya halaman ini
 * tidak bisa dipakai menebak email siapa yang punya akun.
 */
export async function signUp(
  input: unknown,
): Promise<ActionResult<{ needsVerification: boolean }>> {
  const parsed = signUpSchema.safeParse(input); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    // 4
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: siteUrl("/auth/konfirmasi", { next: "/onboarding" }),
    },
  });
  if (error) return err(authErrorCode(error));

  revalidatePath("/", "layout"); // 5
  return ok({ needsVerification: data.session === null });
}

/* --- Google OAuth ------------------------------------------------------- */

const oauthInputSchema = z.object({ next: z.string().nullish() });

/**
 * Mengembalikan URL persetujuan Google. Verifier PKCE disimpan di cookie
 * oleh klien server, lalu `/auth/callback` menukar kodenya menjadi sesi.
 */
export async function signInWithGoogle(
  input: unknown,
): Promise<ActionResult<{ url: string }>> {
  const parsed = oauthInputSchema.safeParse(input ?? {}); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    // 4
    provider: "google",
    options: {
      redirectTo: siteUrl("/auth/callback", { next: safeNextPath(parsed.data.next) }),
    },
  });
  if (error || !data.url) {
    logger.warn("auth.signInWithGoogle gagal", { code: error?.code });
    return err("AUTH_OAUTH_FAILED");
  }
  return ok({ url: data.url });
}

/* --- Lupa & ubah password ----------------------------------------------- */

/**
 * AUTH-03. Selalu berhasil dari sudut pandang pengguna (kecuali dibatasi
 * laju), supaya formulir ini tidak membocorkan email mana yang terdaftar.
 */
export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    // 4
    redirectTo: siteUrl("/auth/konfirmasi", { next: "/auth/ubah-password" }),
  });
  if (error) {
    const code = authErrorCode(error);
    if (code === "AUTH_RATE_LIMITED") return err(code);
    logger.warn("auth.requestPasswordReset gagal", { code: error.code });
  }
  return ok();
}

/** Dipakai setelah membuka tautan reset dan dari `/pengaturan/keamanan`. */
export async function updatePassword(input: unknown): Promise<ActionResult> {
  await requireUser(); // 1

  const parsed = updatePasswordSchema.safeParse(input); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password }); // 4
  if (error) return err(authErrorCode(error));

  revalidatePath("/", "layout"); // 5
  return ok();
}

/* --- Verifikasi email --------------------------------------------------- */

/** Mengirim ulang tautan verifikasi. Hasilnya sengaja sama untuk email apa pun. */
export async function resendVerification(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input); // 2
  if (!parsed.success) return validationError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    // 4
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: siteUrl("/auth/konfirmasi", { next: "/onboarding" }) },
  });
  if (error) {
    const code = authErrorCode(error);
    if (code === "AUTH_RATE_LIMITED") return err(code);
    logger.warn("auth.resendVerification gagal", { code: error.code });
  }
  return ok();
}

/* --- Keluar ------------------------------------------------------------- */

export async function signOut(): Promise<ActionResult> {
  await requireUser(); // 1

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut(); // 4
  if (error) {
    logger.error("auth.signOut gagal", { code: error.code });
    return err("UNKNOWN");
  }

  revalidatePath("/", "layout"); // 5
  return ok();
}
