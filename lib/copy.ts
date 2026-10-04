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

  listingQuality:
    "Saran ini dibuat AI dari foto Anda dan bisa saja kurang tepat. Deskripsi listing tidak berubah kecuali Anda memakainya.",
} as const;

export const AI_LABELS = {
  plantDoctor: "Diagnosis AI",
  harvestQuality: "Penilaian AI",
  forumAssistant: "Jawaban AI",
  barterArbiter: "Penilaian AI",
  logisticsAdvice: "Saran AI",
  listingQuality: "Saran Foto AI",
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

/* --- Label status ---------------------------------------------------------
 * Pemetaan nilai enum database → teks antarmuka. Satu tempat, supaya label
 * yang sama tidak ditulis berbeda di daftar obrolan, daftar transaksi, dan
 * dokumen kesepakatan.
 * ------------------------------------------------------------------------- */

export const TRANSACTION_TYPE_LABELS = {
  sale: "Jual-Beli",
  barter: "Barter",
} as const;

export const TRANSACTION_STATUS_LABELS = {
  negotiating: "Negosiasi",
  agreement_pending: "Menunggu Kesepakatan",
  agreement_signed: "Kesepakatan Terkunci",
  awaiting_payment: "Menunggu Pembayaran",
  paid_in_escrow: "Dana Ditahan",
  preparing: "Diproses",
  in_transit: "Dalam Perjalanan",
  arrived: "Tiba",
  received: "Diterima",
  completed: "Selesai",
  cancelled: "Dibatalkan",
} as const;

/** Label tahap pengantaran — LOG-01. Urutannya mengikuti tracking bar. */
export const DELIVERY_STATUS_LABELS = {
  awaiting_confirmation: "Menunggu Konfirmasi",
  preparing: "Diproses",
  in_transit: "Dalam Perjalanan",
  arrived: "Tiba",
  received: "Diterima",
} as const;

export const DELIVERY_METHOD_LABELS = {
  seller_delivery: "Diantar Pengirim",
  buyer_pickup: "Ambil Sendiri",
} as const;

export const AGREEMENT_STATE_LABELS = {
  draft: "Draf",
  pending_signatures: "Menunggu Persetujuan",
  locked: "Disepakati",
  superseded: "Diganti Versi Baru",
  cancelled: "Dibatalkan",
} as const;

export const ESCROW_STATE_LABELS = {
  none: "Tanpa Rekening Bersama",
  awaiting_payment: "Menunggu Pembayaran",
  held: "Dana Ditahan",
  released: "Dana Diteruskan",
} as const;

/** Putusan Fair-Trade Arbiter — MKT-11. `<pihak>` diisi pemanggil. */
export const BARTER_VERDICT_LABELS = {
  balanced: "Seimbang",
  favors_supplier: "Cenderung menguntungkan pemilik barang",
  favors_buyer: "Cenderung menguntungkan penawar",
  unbalanced: "Tidak seimbang",
} as const;

export const WEATHER_SEVERITY_LABELS = {
  none: "Cuaca aman",
  caution: "Perlu perhatian",
  high: "Risiko cuaca tinggi",
} as const;

/** Penjelasan pembukaan kontak — SPEC.md §9.9. */
export const CONTACT_LOCKED_EXPLAINER =
  "Nomor telepon dan alamat lengkap baru terbuka setelah kesepakatan disetujui kedua pihak.";

/** Penjelasan revisi — DEAL-05. */
export const AGREEMENT_REVISION_EXPLAINER =
  "Mengubah isi kesepakatan membuat versi baru. Semua persetujuan pada versi sebelumnya dibatalkan, dan kedua pihak perlu menekan ACC lagi.";

/** Penjelasan pembatalan — BR-10. */
export const CANCEL_PENALTY_EXPLAINER =
  "Membatalkan setelah kesepakatan disetujui kedua pihak mengurangi Trust Score Anda.";

/**
 * Saran pengemasan umum saat Logistics Advisor gagal — SPEC.md §9.10.
 * Tidak menyebut cuaca dan selalu `severity = 'none'`.
 */
export const GENERIC_LOGISTICS_ADVICE = {
  seller_delivery: {
    summary: "Saran umum pengemasan untuk pengantaran hasil panen.",
    tips: [
      {
        action:
          "Kemas barang dalam wadah berlubang udara dan jangan ditumpuk terlalu padat.",
        reason: "Sirkulasi udara mencegah barang cepat lembap dan memar.",
      },
      {
        action: "Pisahkan sayur berdaun dari barang yang lebih berat atau keras.",
        reason: "Daun mudah rusak bila tertindih.",
      },
      {
        action: "Kabari penerima sebelum berangkat agar barang tidak menunggu lama.",
        reason: "Hasil panen segar paling baik diterima secepatnya.",
      },
    ],
  },
  buyer_pickup: {
    summary: "Saran umum untuk barang yang akan diambil sendiri oleh penerima.",
    tips: [
      {
        action: "Siapkan barang mendekati waktu pengambilan yang disepakati.",
        reason: "Barang segar lebih awet bila tidak lama terpapar udara luar.",
      },
      {
        action:
          "Simpan sementara di tempat teduh dan sejuk, jauh dari sinar matahari langsung.",
        reason: "Panas mempercepat layu dan busuk.",
      },
    ],
  },
} as const;
