import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { clientEnv } from "@/lib/config/env";
import { DEV_AUTH_BYPASS } from "@/lib/mock/devAuth";

/**
 * Penyegaran cookie sesi Supabase pada setiap permintaan.
 *
 * Proxy ini HANYA menyegarkan sesi dan menangani pengalihan paling kasar
 * (belum masuk → halaman masuk). Pemeriksaan verifikasi email, onboarding,
 * dan peran dilakukan di layout/page lewat `lib/auth/guards.ts`, karena
 * ketiganya butuh membaca tabel `profiles` dan proxy tidak boleh melakukan
 * kueri database pada setiap permintaan.
 */

/** Rute yang boleh dibuka tanpa sesi. */
const PUBLIC_PREFIXES = ["/auth", "/legal", "/profil"] as const;

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Dengan Fluid compute, jangan menyimpan klien ini di variabel global.
  // Selalu buat yang baru pada setiap permintaan.
  const supabase = createServerClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // JANGAN menyisipkan kode antara createServerClient dan getClaims().
  // Kesalahan di sini menyebabkan pengguna logout secara acak dan sangat
  // sulit dilacak.
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims);

  const { pathname, search } = request.nextUrl;

  if (!hasSession && !isPublicPath(pathname) && !DEV_AUTH_BYPASS) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/masuk";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // Objek `supabaseResponse` harus dikembalikan apa adanya. Bila Anda membuat
  // response baru, salin seluruh cookie-nya — jika tidak, peramban dan server
  // kehilangan sinkronisasi dan sesi pengguna terputus lebih awal.
  return supabaseResponse;
}
