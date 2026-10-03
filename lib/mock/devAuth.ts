import { env } from "@/lib/config/env";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Lewati autentikasi saat pengembangan — HAPUS bersama `lib/mock/`.
 *
 * Mengapa ada:
 *   Halaman masuk dan profil belum hidup, padahal halaman aplikasi perlu
 *   diperiksa tampilannya. Selama sakelar ini menyala, proxy tidak
 *   mengalihkan ke `/auth/masuk` dan pengunjung tanpa sesi dianggap sebagai
 *   `DEV_USER`. Sesi Supabase yang asli tetap didahulukan bila ada.
 *
 * Tidak pernah aktif di produksi (`next build` / `next start`) apa pun nilai
 * sakelarnya. Ubah ke `false` untuk menguji alur pengalihan yang sebenarnya.
 */
const ENABLED = true;

export const DEV_AUTH_BYPASS = ENABLED && !env.isProduction;

export const DEV_USER: SessionUser = {
  id: "00000000-0000-4000-8000-0000000de001",
  email: "pengembang@tanera.test",
  emailVerified: true,
  onboardedAt: "2026-10-01T00:00:00.000Z",
  username: "pengembang",
  fullName: "Pengguna Uji",
  avatarUrl: null,
  role: "member",
  trustScore: 72,
  searchRadiusM: 5000,
};
