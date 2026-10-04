/**
 * Kode error domain dan pesannya dalam Bahasa Indonesia.
 *
 * Kode adalah union, bukan string sembarang di tempat pemakaian — agar
 * TypeScript menangkap kode yang salah tulis dan agar setiap kode punya
 * pesan yang dapat dibaca pengguna.
 *
 * Pesan di sini DIBACA PENGGUNA. Jangan memuat istilah teknis, nama tabel,
 * atau isi error dari database.
 */

export const ERROR_MESSAGES = {
  /* --- Umum ------------------------------------------------------------- */
  UNKNOWN: "Terjadi kesalahan. Coba lagi sebentar.",
  VALIDATION_FAILED: "Ada isian yang belum benar. Periksa kembali.",
  UNAUTHENTICATED: "Masuk dulu untuk melanjutkan.",
  EMAIL_NOT_VERIFIED: "Verifikasi email Anda dulu untuk memakai fitur ini.",
  ONBOARDING_INCOMPLETE: "Selesaikan pengaturan awal akun Anda dulu.",
  FORBIDDEN: "Anda tidak punya akses untuk tindakan ini.",
  NOT_FOUND: "Yang Anda cari tidak ditemukan.",
  RATE_LIMITED: "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.",
  USER_BLOCKED:
    "Anda tidak dapat berinteraksi dengan pengguna ini karena salah satu dari Anda memblokirnya.",

  /* --- Autentikasi ----------------------------------------------------- */
  AUTH_INVALID_CREDENTIALS: "Email atau kata sandi salah. Periksa kembali.",
  AUTH_EMAIL_NOT_CONFIRMED:
    "Email Anda belum diverifikasi. Buka tautan yang kami kirim ke email Anda.",
  AUTH_EMAIL_EXISTS: "Email ini sudah terdaftar. Coba masuk, atau atur ulang kata sandi.",
  AUTH_WEAK_PASSWORD:
    "Password terlalu mudah ditebak. Pakai minimal 8 karakter campuran.",
  AUTH_SAME_PASSWORD: "Kata sandi baru tidak boleh sama dengan kata sandi lama.",
  AUTH_RATE_LIMITED: "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.",
  AUTH_LINK_EXPIRED: "Tautan sudah kedaluwarsa. Minta tautan baru.",
  AUTH_OAUTH_FAILED: "Gagal masuk dengan Google. Coba lagi sebentar.",

  /* --- Listing ---------------------------------------------------------- */
  LISTING_CREATE_FAILED: "Listing gagal disimpan. Coba lagi.",
  LISTING_UPDATE_FAILED: "Perubahan listing gagal disimpan.",
  LISTING_NOT_ACTIVE: "Listing ini sudah tidak tersedia.",
  LISTING_OWN_ITEM: "Anda tidak dapat membeli atau membarter barang sendiri.",
  LISTING_INSUFFICIENT_QUANTITY: "Kuantitas yang diminta melebihi yang tersedia.",
  LISTING_IMAGE_LIMIT: "Maksimum lima foto per listing.",
  PURCHASE_NOT_ALLOWED: "Barang ini hanya dibuka untuk barter.",

  /* --- Inventaris & barter ---------------------------------------------- */
  INVENTORY_INSUFFICIENT: "Kuantitas yang ditawarkan melebihi stok inventaris Anda.",
  BARTER_NOT_ALLOWED: "Barang ini tidak dibuka untuk barter.",
  BARTER_EMPTY_OFFER: "Pilih minimal satu barang untuk ditawarkan.",
  ARBITER_UNAVAILABLE:
    "Penilaian otomatis sedang tidak tersedia. Anda tetap dapat mengirim penawaran.",

  /* --- Obrolan ---------------------------------------------------------- */
  MESSAGE_EMPTY: "Tulis pesan atau lampirkan gambar terlebih dahulu.",
  MESSAGE_SEND_FAILED: "Pesan gagal terkirim. Coba lagi.",

  /* --- Kesepakatan ------------------------------------------------------ */
  AGREEMENT_ALREADY_LOCKED:
    "Kesepakatan sudah disetujui kedua pihak dan tidak dapat diubah.",
  AGREEMENT_ALREADY_SIGNED: "Anda sudah menyetujui kesepakatan ini.",
  AGREEMENT_NOT_PARTY: "Hanya pihak dalam transaksi ini yang dapat menyetujui.",
  AGREEMENT_SUPERSEDED: "Kesepakatan ini sudah diganti versi yang lebih baru.",

  /* --- Escrow & pembayaran ---------------------------------------------- */
  PAYMENT_CREATE_FAILED: "Tagihan gagal dibuat. Coba lagi.",
  PAYMENT_ALREADY_PAID: "Transaksi ini sudah dibayar.",
  ESCROW_NOT_HELD: "Dana belum ditahan untuk transaksi ini.",
  ESCROW_ALREADY_RELEASED: "Dana sudah diteruskan ke penjual.",
  ESCROW_RELEASE_NOT_ALLOWED:
    "Dana hanya dapat diteruskan setelah pembeli mengonfirmasi penerimaan.",
  ESCROW_CANCEL_NOT_ALLOWED:
    "Transaksi dengan dana yang sudah ditahan tidak dapat dibatalkan. Hubungi penjual lewat obrolan untuk menyepakati penyelesaiannya.",

  /* --- Transaksi & pengantaran ------------------------------------------ */
  TRANSACTION_INVALID_TRANSITION:
    "Tahap transaksi tidak dapat dilanjutkan dari status saat ini.",
  TRANSACTION_CANCEL_NOT_ALLOWED: "Transaksi tidak dapat dibatalkan pada tahap ini.",
  DELIVERY_WRONG_ACTOR: "Tahap ini hanya dapat dijalankan oleh pihak yang lain.",
  DELIVERY_WRONG_STAGE: "Tahap pengantaran tidak berurutan.",
  RECEIPT_ALREADY_CONFIRMED: "Penerimaan sudah dikonfirmasi.",

  /* --- Forum ------------------------------------------------------------ */
  FORUM_POST_FAILED: "Kiriman gagal disimpan.",
  FORUM_COMMENT_DEPTH: "Balasan hanya dapat sampai dua tingkat.",
  FORUM_ACCEPT_AI_ANSWER: "Jawaban AI tidak dapat ditandai sebagai jawaban terpilih.",
  FORUM_NOT_AUTHOR: "Hanya penulis kiriman yang dapat menandai jawaban terpilih.",

  /* --- Moderasi --------------------------------------------------------- */
  REPORT_ALREADY_SENT: "Anda sudah melaporkan konten ini. Moderator akan meninjaunya.",

  /* --- Plant Doctor ----------------------------------------------------- */
  DIAGNOSIS_FAILED: "Diagnosis gagal. Coba lagi atau tanyakan ke warga di forum.",
  DIAGNOSIS_NOT_A_PLANT: "Foto tidak dikenali sebagai tanaman. Coba foto ulang.",
  DIAGNOSIS_LOW_CONFIDENCE: "Gambar belum cukup jelas untuk didiagnosis.",

  /* --- Ulasan ----------------------------------------------------------- */
  REVIEW_WINDOW_CLOSED: "Masa pemberian ulasan untuk transaksi ini sudah lewat.",
  REVIEW_ALREADY_GIVEN: "Anda sudah memberi ulasan untuk transaksi ini.",
  REVIEW_TRANSACTION_NOT_COMPLETED:
    "Ulasan hanya dapat diberikan setelah transaksi selesai.",

  /* --- Unggahan --------------------------------------------------------- */
  UPLOAD_TOO_LARGE: "Ukuran berkas melebihi 2 MB. Coba foto dengan resolusi lebih kecil.",
  UPLOAD_WRONG_TYPE: "Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.",
  UPLOAD_FAILED: "Gambar gagal diunggah. Coba lagi.",
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

export function errorMessage(code: ErrorCode): string {
  return ERROR_MESSAGES[code];
}

/**
 * Error yang dilempar oleh lapisan kueri — kegagalan baca adalah masalah
 * nyata dan ditangkap oleh `error.tsx`.
 *
 * Server Action TIDAK melempar untuk kegagalan yang diharapkan; ia
 * mengembalikan `ActionResult`. Lihat lib/result.ts.
 */
export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, options?: { cause?: unknown }) {
    super(ERROR_MESSAGES[code], options);
    this.name = "AppError";
    this.code = code;
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
