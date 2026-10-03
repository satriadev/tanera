import { type NextRequest, NextResponse } from "next/server";

import { safeNextPath } from "@/features/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Route handler untuk callback OAuth (misal: masuk dengan Google).
 *
 * Menerima authorization code dari Google/Supabase setelah pengguna menyetujui login,
 * menukarnya menjadi sesi cookie aktif, lalu mengalihkan pengguna ke halaman tujuan.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error");

  // Jika penyedia OAuth mengembalikan error (misal: pengguna membatalkan izin)
  if (oauthError) {
    const errorUrl = new URL("/auth/masuk", request.url);
    errorUrl.searchParams.set("error", "oauth_failed");
    return NextResponse.redirect(errorUrl);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // Jika penukaran kode gagal atau kode tidak ditemukan
  const fallbackUrl = new URL("/auth/masuk", request.url);
  fallbackUrl.searchParams.set("error", "oauth_failed");
  return NextResponse.redirect(fallbackUrl);
}
