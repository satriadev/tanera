import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";

/**
 * Pemetaan error Supabase Auth ke kode error Tanera.
 *
 * Pesan mentah dari Supabase berbahasa Inggris dan sebagian bersifat teknis
 * ("AuthApiError: Invalid login credentials"). Pengguna tidak boleh melihat
 * itu — SPEC.md §6.9. Server Action mengembalikan kodenya; pesannya ada di
 * `lib/errors.ts`.
 */

const BY_CODE: Record<string, ErrorCode> = {
  invalid_credentials: "AUTH_INVALID_CREDENTIALS",
  email_not_confirmed: "AUTH_EMAIL_NOT_CONFIRMED",
  user_already_exists: "AUTH_EMAIL_EXISTS",
  email_exists: "AUTH_EMAIL_EXISTS",
  weak_password: "AUTH_WEAK_PASSWORD",
  same_password: "AUTH_SAME_PASSWORD",
  over_request_rate_limit: "AUTH_RATE_LIMITED",
  over_email_send_rate_limit: "AUTH_RATE_LIMITED",
  otp_expired: "AUTH_LINK_EXPIRED",
  flow_state_expired: "AUTH_LINK_EXPIRED",
  oauth_failed: "AUTH_OAUTH_FAILED",
  validation_failed: "VALIDATION_FAILED",
};

/**
 * Menerima error apa pun dari SDK dan mengembalikan kode yang aman.
 * Menerima `unknown` karena bentuk error SDK tidak selalu sama.
 */
export function authErrorCode(error: unknown): ErrorCode {
  if (!error || typeof error !== "object") return "UNKNOWN";

  const code = "code" in error ? error.code : undefined;
  if (typeof code === "string" && code in BY_CODE) return BY_CODE[code] ?? "UNKNOWN";

  // Supabase versi lama tidak selalu mengisi `code`; cocokkan pesannya.
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";
  if (message.includes("invalid login credentials")) return "AUTH_INVALID_CREDENTIALS";
  if (message.includes("email not confirmed")) return "AUTH_EMAIL_NOT_CONFIRMED";
  if (message.includes("already registered")) return "AUTH_EMAIL_EXISTS";
  if (message.includes("rate limit")) return "AUTH_RATE_LIMITED";
  return "UNKNOWN";
}

/** Pesan untuk kode error yang datang lewat query string (`?error=`). */
export function authErrorMessage(error: unknown): string {
  return ERROR_MESSAGES[authErrorCode(error)];
}

/**
 * Membersihkan parameter `next` agar hanya menerima path internal.
 *
 * Tanpa ini, `?next=https://situs-lain` menjadikan halaman login kita alat
 * pengalihan terbuka.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return "/beranda";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/beranda";
  }
  return next;
}
