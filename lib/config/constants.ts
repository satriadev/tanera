/**
 * Ambang dan batas domain Tanera.
 *
 * Setiap nilai di sini berasal dari kebutuhan fungsional atau aturan bisnis
 * di SPEC.md §2. Jangan menuliskan angka-angka ini langsung di kode fitur —
 * impor dari sini, agar mengubahnya hanya perlu satu tempat.
 */

/* --- Lokasi & jarak ------------------------------------------------------ */

/** BR-12: di atas 25 km premis hiperlokal gugur. */
export const MAX_SEARCH_RADIUS_KM = 25;
export const DEFAULT_SEARCH_RADIUS_KM = 5;
export const SEARCH_RADIUS_OPTIONS_KM = [1, 3, 5, 10, 25] as const;

/** FR-AUTH-05: titik publik di-snap ke grid sebesar ini. */
export const LOCATION_SNAP_GRID_METERS = 300;

/* --- Listing ------------------------------------------------------------- */

export const LISTING_MAX_IMAGES = 5;
export const LISTING_TITLE_MIN = 3;
export const LISTING_TITLE_MAX = 80;
export const LISTING_DESCRIPTION_MAX = 2000;

/** FR-MKT-06: peringatan non-blokir bila harga menyimpang lebih dari ini. */
export const PRICE_DEVIATION_WARNING_PERCENT = 25;

export const LISTING_UNITS = [
  "kg",
  "gram",
  "ikat",
  "buah",
  "butir",
  "liter",
  "pot",
] as const;

export type ListingUnit = (typeof LISTING_UNITS)[number];

/* --- Barter -------------------------------------------------------------- */

/** Ambang putusan Fair-Trade Arbiter — SPEC.md §9.5. */
export const BARTER_BALANCED_MAX_GAP_PERCENT = 10;
export const BARTER_UNBALANCED_MIN_GAP_PERCENT = 30;

/** Uang penyeimbang dibulatkan ke kelipatan ini. */
export const BALANCE_PAYMENT_ROUNDING_IDR = 500;

/* --- Escrow & transaksi -------------------------------------------------- */

/** FR-DEAL-08: dana dilepas otomatis setelah jendela ini tanpa sanggahan. */
export const ESCROW_AUTO_RELEASE_HOURS = 72;

/** Peringatan dikirim ke buyer sebelum pelepasan otomatis. */
export const ESCROW_AUTO_RELEASE_WARNING_HOURS = 48;

/** SPEC.md §9.10: pembayaran `pending` selama ini dicek ulang ke Midtrans. */
export const PAYMENT_RECONCILE_MIN_AGE_MINUTES = 15;

/** Tagihan `pending` yang tidak dikenal Midtrans setelah ini dianggap kedaluwarsa. */
export const PAYMENT_UNKNOWN_EXPIRE_HOURS = 24;

/** BR-11: masa pemberian ulasan setelah transaksi selesai. */
export const REVIEW_WINDOW_DAYS = 30;

/** Pengantaran dianggap terlambat setelah ini — memicu penalti honesty. */
export const LATE_DELIVERY_THRESHOLD_HOURS = 48;

/** LOG-10: laporan lokasi dengan akurasi lebih buruk dari ini ditolak. */
export const DELIVERY_LOCATION_MAX_ACCURACY_M = 5000;
/** LOG-10: di atas ini UI memperingatkan bahwa lokasi kurang tepat. */
export const DELIVERY_LOCATION_WEAK_ACCURACY_M = 500;
/** LOG-10: tanda `Tiba` sejauh ini dari area tujuan ditandai di peta. */
export const DELIVERY_ARRIVAL_FAR_M = 1000;

/* --- Forum --------------------------------------------------------------- */

/** FR-FRM-04: AI baru menjawab setelah jeda ini, agar warga sempat lebih dulu. */
export const FORUM_AI_ANSWER_DELAY_MINUTES = 30;

/** AI tidak menjawab kiriman yang lebih tua dari ini. */
export const FORUM_AI_ANSWER_MAX_POST_AGE_DAYS = 7;

export const FORUM_AI_MAX_ATTEMPTS = 3;
export const FORUM_COMMENT_MAX_DEPTH = 2;

/** FR-FRM-07: jendela perhitungan Weekly Hits. */
export const FORUM_WEEKLY_HITS_WINDOW_DAYS = 7;

/** FR-FRM-09: ambang panel "Sedang terjadi di sekitarmu". */
export const OUTBREAK_SIGNAL_MIN_POSTS = 3;
export const OUTBREAK_SIGNAL_RADIUS_KM = 5;

/* --- Plant Doctor -------------------------------------------------------- */

/** FR-DOC-05: di bawah ini, tidak ada diagnosis yang ditampilkan. */
export const DIAGNOSIS_MIN_CONFIDENCE = 0.6;

/** FR-DOC-03: tepat tiga langkah penanganan. Bukan dua, bukan empat. */
export const DIAGNOSIS_STEP_COUNT = 3;

/** Hasil untuk gambar yang sama dipakai ulang selama ini, untuk menekan biaya. */
export const DIAGNOSIS_CACHE_HOURS = 24;

/* --- Unggahan gambar ----------------------------------------------------- */

/**
 * Batas ukuran berkas.
 *
 * Pertahanan sebenarnya adalah kompresi di klien ke `IMAGE_MAX_DIMENSION_PX`:
 * foto 1600 px JPEG q0,8 biasanya 250-600 KB, puncaknya sekitar 1,2 MB untuk
 * gambar yang sangat berdetail. Batas di bawah adalah jaring terakhir —
 * menangkap kekeliruan dan menutup penyalahgunaan, tanpa menolak foto wajar
 * dari kamera ponsel yang kompresinya kurang efisien.
 *
 * Harus sama dengan `file_size_limit` tiap bucket di migrasi storage.
 */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Avatar ditampilkan 32-64 px; 512 px terkompresi sekitar 80 KB. */
export const AVATAR_MAX_BYTES = 1 * 1024 * 1024;
export const AVATAR_MAX_DIMENSION_PX = 512;

/**
 * Masa berlaku URL bertanda tangan untuk bucket privat (`inventory-images`,
 * `plant-scans`). Cukup untuk satu sesi browsing; foto dibuat ulang setiap
 * halaman dimuat — lihat `features/inventory/server/queries.ts`.
 */
export const SIGNED_IMAGE_URL_TTL_SECONDS = 3600;

export const IMAGE_MAX_DIMENSION_PX = 1600;
export const IMAGE_COMPRESSION_QUALITY = 0.8;
export const IMAGE_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/* --- Trust Score --------------------------------------------------------- */

/** FR-AUTH-06: bobot komponen. Mengubahnya butuh kesepakatan tim. */
export const TRUST_SCORE_WEIGHTS = {
  honesty: 0.5,
  quality: 0.3,
  education: 0.2,
} as const;

export const TRUST_SCORE_INITIAL = 60;

/** Ambang lencana — FR-AUTH-08. */
export const BADGE_THRESHOLDS = {
  trustedNeighbor: { trustScore: 75, completedTransactions: 5 },
  communityPillar: { trustScore: 88, completedTransactions: 20 },
  knowledgeKeeper: { acceptedAnswers: 15, minUpvotesPerAnswer: 3 },
  fairBarterPartner: { completedBarters: 10 },
} as const;

/* --- Cache & paginasi ---------------------------------------------------- */

export const WEATHER_CACHE_MINUTES = 60;
export const PRICE_INDEX_CACHE_HOURS = 6;
export const CATALOG_PAGE_SIZE = 20;
export const FORUM_PAGE_SIZE = 20;
export const CHAT_PAGE_SIZE = 50;
