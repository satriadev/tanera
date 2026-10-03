/**
 * Teks penafian dan teks pengganti yang diulang di banyak tempat.
 *
 * Dipusatkan di sini karena: (a) kalimatnya harus sama persis di setiap
 * tempat agar pengguna mengenalinya, dan (b) bila perlu direvisi, satu
 * perubahan cukup.
 *
 * Ini juga pemetaan tunggal antara kode berbahasa Inggris dan antarmuka
 * berbahasa Indonesia.
 */

export const AI_DISCLAIMERS = {
  plantDoctor:
    "Diagnosis ini dugaan awal dari AI berdasarkan foto Anda, bukan pengganti pemeriksaan penyuluh pertanian. Bila tanaman memburuk, tanyakan ke warga di forum.",

  harvestQuality:
    "Penilaian ini dugaan awal dari AI berdasarkan foto. Periksa sendiri kondisi barang sebelum menetapkan harga atau mengirimkannya.",

  forumAssistant:
    "Jawaban ini dari AI dan bisa saja kurang tepat. Warga yang lebih berpengalaman dipersilakan melengkapi atau mengoreksi.",

  barterArbiter:
    "Penilaian ini membandingkan nilai acuan barang, bukan harga pasti. Kesepakatan akhir tetap milik Anda dan mitra barter Anda.",

  logisticsAdvice:
    "Saran ini dibuat AI dari prakiraan cuaca dan jenis barang Anda. Gunakan penilaian Anda sendiri untuk kondisi di lapangan.",
} as const;

export const AI_LABELS = {
  plantDoctor: "Diagnosis AI",
  harvestQuality: "Penilaian AI",
  forumAssistant: "Jawaban AI",
  barterArbiter: "Penilaian AI",
  logisticsAdvice: "Saran AI",
} as const;

/** Teks saat integrasi gagal — SPEC.md §9.10. */
export const FALLBACK_NOTICES = {
  noWeatherData: "Saran umum tanpa data cuaca terkini.",

  arbiterUnavailable:
    "Penilaian otomatis sedang tidak tersedia. Selisih nilai dihitung dari nilai acuan barang; Anda tetap dapat mengirim penawaran dan membahasnya lewat obrolan.",

  stalePriceData: (date: string) =>
    `Data harga pasar per ${date}. Gunakan sebagai perkiraan.`,

  internalReferencePrice:
    "Belum ada data harga pasar untuk kategori ini. Angka di bawah adalah nilai acuan internal Tanera.",

  realtimeReconnecting: "Menyambung ulang…",
} as const;

/** Penjelasan escrow yang ditampilkan sebelum pembayaran — FR-DEAL-07. */
export const ESCROW_EXPLAINER =
  "Pembayaran Anda ditahan oleh Tanera dan baru diteruskan ke penjual setelah Anda menekan Konfirmasi Penerimaan.";

/** Penjelasan pelepasan otomatis — FR-DEAL-08. */
export const ESCROW_AUTO_RELEASE_EXPLAINER =
  "Bila Anda tidak mengonfirmasi dalam 3 hari setelah barang ditandai tiba, dana diteruskan otomatis ke penjual.";

/** Penjelasan privasi lokasi di onboarding dan pengaturan — FR-AUTH-05. */
export const LOCATION_PRIVACY_EXPLAINER =
  "Lokasi detail Anda disimpan terenkripsi dan tidak pernah ditampilkan. Yang dilihat warga lain hanya area perkiraan dalam radius sekitar 300 meter. Alamat lengkap baru terbuka ke mitra transaksi setelah kesepakatan disetujui kedua pihak.";

/** Penjelasan dual-approval — FR-DEAL-04. */
export const DUAL_APPROVAL_EXPLAINER =
  "Kesepakatan baru berlaku setelah Anda dan mitra transaksi menekan ACC. Sebelum itu, transaksi tidak dapat dilanjutkan.";
