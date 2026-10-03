import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { safeNextPath } from "@/features/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Route handler untuk konfirmasi email dan token reset password.
 *
 * Menerima token dari tautan yang dikirimkan Supabase ke email pengguna,
 * menukarnya menjadi sesi cookie aktif, lalu mengalihkan ke halaman tujuan.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");

  const supabase = await createClient();

  // 1. Alur token_hash (format OTP link standar Supabase Auth)
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // 2. Alur PKCE code (bila email konfirmasi memakai authorization code)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // Jika token salah atau sudah kedaluwarsa, arahkan ke login dengan pesan error
  const fallbackUrl = new URL("/auth/masuk", request.url);
  fallbackUrl.searchParams.set("error", "otp_expired");
  return NextResponse.redirect(fallbackUrl);
}

