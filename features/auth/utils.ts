/**
 * Pemetaan error Supabase Auth ke pesan Bahasa Indonesia.
 *
 * Pesan mentah dari Supabase berbahasa Inggris dan sebagian bersifat teknis
 * ("AuthApiError: Invalid login credentials"). Pengguna tidak boleh melihat
 * itu — SPEC.md §6.9.
 */

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email atau password salah. Periksa kembali.",
  email_not_confirmed:
    "Email Anda belum diverifikasi. Buka tautan yang kami kirim ke email Anda.",
  user_already_exists: "Email ini sudah terdaftar. Coba masuk, atau reset password.",
  email_exists: "Email ini sudah terdaftar. Coba masuk, atau reset password.",
  weak_password: "Password terlalu mudah ditebak. Pakai minimal 8 karakter campuran.",
  over_request_rate_limit:
    "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.",
  over_email_send_rate_limit:
    "Terlalu banyak permintaan email. Tunggu beberapa menit, lalu coba lagi.",
  same_password: "Password baru tidak boleh sama dengan password lama.",
  otp_expired: "Tautan sudah kedaluwarsa. Minta tautan baru.",
  oauth_failed: "Gagal masuk dengan Google. Coba lagi sebentar.",
  validation_failed: "Ada isian yang belum benar. Periksa kembali.",
};

const FALLBACK = "Terjadi kesalahan. Coba lagi sebentar.";

/**
 * Menerima error apa pun dan mengembalikan pesan yang aman ditampilkan.
 *
 * Menerima `unknown` karena pemanggil tidak selalu tahu bentuk error dari
 * SDK; kepercayaan datang dari pemeriksaan di dalam fungsi ini.
 */
export function authErrorMessage(error: unknown): string {
  if (!error || typeof error !== "object") return FALLBACK;

  const code = "code" in error ? error.code : undefined;
  if (typeof code === "string" && code in MESSAGES) return MESSAGES[code];

  // Supabase versi lama tidak selalu mengisi `code`; cocokkan pesannya.
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";

  if (message.includes("invalid login credentials")) return MESSAGES.invalid_credentials;
  if (message.includes("email not confirmed")) return MESSAGES.email_not_confirmed;
  if (message.includes("already registered")) return MESSAGES.user_already_exists;
  if (message.includes("rate limit")) return MESSAGES.over_request_rate_limit;

  return FALLBACK;
}

/**
 * Membersihkan parameter `next` agar hanya menerima path internal.
 *
 * Tanpa ini, `?next=https://situs-lain` menjadikan halaman login kita alat
 * pengalihan terbuka.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return "/beranda";
  if (!next.startsWith("/") || next.startsWith("//")) return "/beranda";
  return next;
}
