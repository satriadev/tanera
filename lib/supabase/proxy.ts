import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { clientEnv } from "@/lib/config/env";

/**
 * Penyegaran cookie sesi Supabase pada setiap permintaan.
 *
 * Proxy ini HANYA menyegarkan sesi dan menangani dua pengalihan kasar dari
 * SPEC.md §4.10 yang cukup diputuskan dari ada-tidaknya sesi:
 *
 *   belum masuk  → rute terlindungi        → /auth/masuk?next=<asal>
 *   sudah masuk  → /, /auth/masuk, daftar,  → /beranda
 *                  lupa-password
 *
 * Pemeriksaan verifikasi email, onboarding, dan peran dilakukan di
 * layout/page lewat `lib/auth/guards.ts`, karena ketiganya butuh membaca
 * tabel `profiles` dan proxy tidak boleh melakukan kueri database pada
 * setiap permintaan.
 */

/**
 * Rute yang boleh dibuka tanpa sesi. `/api` ikut di sini karena webhook
 * Midtrans dan cron tidak membawa sesi pengguna — setiap route handler
 * memeriksa autentikasinya sendiri (tanda tangan webhook, `CRON_SECRET`,
 * atau `requireUser`).
 */
const PUBLIC_PREFIXES = ["/auth", "/legal", "/profil", "/api"] as const;

/**
 * Halaman yang tidak ada gunanya bagi pengguna yang sudah masuk. Bukan
 * seluruh `/auth`: `/auth/ubah-password`, `/auth/konfirmasi`, dan
 * `/auth/callback` justru dipakai saat sesi ada.
 */
const SIGNED_IN_REDIRECTS = new Set([
  "/",
  "/auth/masuk",
  "/auth/daftar",
  "/auth/lupa-password",
]);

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

  if (!hasSession && !isPublicPath(pathname)) {
    return redirectKeepingCookies(supabaseResponse, request, "/auth/masuk", {
      next: `${pathname}${search}`,
    });
  }

  if (hasSession && SIGNED_IN_REDIRECTS.has(pathname)) {
    return redirectKeepingCookies(supabaseResponse, request, "/beranda");
  }

  // Objek `supabaseResponse` harus dikembalikan apa adanya. Bila Anda membuat
  // response baru, salin seluruh cookie-nya — jika tidak, peramban dan server
  // kehilangan sinkronisasi dan sesi pengguna terputus lebih awal.
  return supabaseResponse;
}

/**
 * Pengalihan yang membawa cookie sesi hasil penyegaran. Tanpa menyalin
 * cookie, token yang baru diperbarui hilang dan pengguna keluar lebih awal.
 */
function redirectKeepingCookies(
  from: NextResponse,
  request: NextRequest,
  pathname: string,
  params: Record<string, string> = {},
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) response.cookies.set(cookie);
  return response;
}
