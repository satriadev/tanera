import {
  Banknote,
  CloudRain,
  FileSignature,
  type LucideIcon,
  Lock,
  MessagesSquare,
  Repeat,
  ScanLine,
  ShieldCheck,
  Sprout,
} from "lucide-react";

import type { ImageSlotData } from "@/components/shared/ImageSlot";

/**
 * Isi halaman landing.
 *
 * Dipisahkan dari komponen supaya mengganti teks atau gambar tidak berarti
 * menyentuh markup.
 *
 * ────────────────────────────────────────────────────────────────────────
 *  SELURUH ISI BERKAS INI MASIH DUMMY
 *
 *  Gambar: setiap `image` punya `src: null`. Halaman menampilkan kotak
 *  bertanda berisi keterangan gambar apa yang seharusnya ada di situ.
 *  Isi `src` dengan path di `/public` (mis. `/landing/hero.jpg`) dan
 *  gambarnya langsung terpakai — markup tidak perlu diubah.
 *
 *  Teks: ditulis ringkas. Landing yang padat teks tidak dibaca; tiap
 *  bagian dijaga satu gagasan saja. Kalau perlu menjelaskan lebih panjang,
 *  tempatnya di halaman tersendiri, bukan ditambahkan di sini.
 *
 *  `partners` dan `testimonials` adalah klaim tentang pihak lain. Sebelum
 *  landing dibuka ke PUBLIK: ganti dengan yang nyata, atau kosongkan
 *  arraynya — bagiannya hilang sendiri dari halaman.
 * ────────────────────────────────────────────────────────────────────────
 */

const noImage = (alt: string): ImageSlotData => ({ src: null, alt });

/* --- Pembuka -------------------------------------------------------------- */

/**
 * Satu potong judul.
 *
 * Judul dipecah jadi segmen agar bagian yang ditekankan dapat diwarnai
 * primer tanpa menyelipkan markup ke dalam teks. Tepat SATU segmen boleh
 * `accent: true` — dua penekanan berarti tidak ada yang ditekankan.
 */
export type HeadlineSegment = {
  text: string;
  accent?: boolean;
};

/**
 * Dipisah dengan anotasi tipe eksplisit, bukan ikut `as const` di bawah:
 * `as const` akan mempersempit `accent` menjadi literal yang hanya ada pada
 * segmen kedua, sehingga `segment.accent` tidak dapat dibaca saat dirender.
 */
const heroTitle: readonly HeadlineSegment[] = [
  { text: "Dari kebun tetangga, " },
  { text: "menembus ketidakpastian pangan", accent: true },
];

export const hero = {
  badge: "Ekosistem pangan hiperlokal",
  title: heroTitle,
  lead: "Jual surplus panen Anda, atau tukar langsung dengan kebutuhan lain. Dengan pengaman transaksi dan pendampingan AI.",
  image: noImage(
    "Foto utama: warga memanen cabai di pot pekarangan, diambil dari dekat, cahaya pagi.",
  ),
} as const;

/**
 * Judul tanpa segmen, untuk `<title>` dan metadata — tempat yang tidak bisa
 * memuat markup. Diturunkan, bukan ditulis ulang, supaya tidak pernah
 * berbeda dari yang tampil di halaman.
 */
export const heroTitlePlain: string = hero.title.map((segment) => segment.text).join("");

/* --- Kontak --------------------------------------------------------------- */

export const contactInfo = {
  email: "halo@tanera.com",
  phone: "0800 0000 0000",
  address: "Denpasar, Bali",
  responseTime: "Biasanya dibalas dalam 1x24 jam kerja.",
} as const;

/* --- Masalah & dampak ----------------------------------------------------- */

export type ProblemItem = {
  problem: string;
  impact: string;
};

export const problems: readonly ProblemItem[] = [
  {
    problem: "Panen berlebih tidak punya saluran",
    impact: "Hasil rawatan berbulan-bulan berakhir membusuk di dapur.",
  },
  {
    problem: "Punya hasil kebun, tidak punya uang tunai",
    impact: "Surplus panen tidak bisa ditukar jadi kebutuhan lain.",
  },
  {
    problem: "Pengetahuan bertani tersebar dan hilang",
    impact: "Kesalahan yang sama diulang; hama menyebar tanpa peringatan.",
  },
  {
    problem: "Transaksi tetangga mengandalkan percaya buta",
    impact: "Warga memilih tidak bertransaksi daripada menanggung risikonya.",
  },
] as const;

/* --- Cara kerja ----------------------------------------------------------- */

/**
 * Satu-satunya tempat "cara memakai" dijelaskan.
 *
 * Fitur di bawah hanya menerangkan APA dan KENAPA; langkah pemakaian
 * terkumpul di sini supaya pembaca tidak membaca enam daftar langkah yang
 * saling tumpang tindih.
 */
export type HowToStep = {
  title: string;
  body: string;
};

export const howItWorks: readonly HowToStep[] = [
  {
    title: "Unggah panen",
    body: "Foto hasilnya, pilih dijual atau dibarter. Rentang harga pasar muncul otomatis.",
  },
  {
    title: "Temukan tetangga",
    body: "Katalog menampilkan panen dalam radius Anda, yang terdekat lebih dulu.",
  },
  {
    title: "Kunci kesepakatan",
    body: "Negosiasi di obrolan, lalu kunci detailnya. Berlaku setelah kedua pihak menekan ACC.",
  },
  {
    title: "Bayar lewat rekening bersama",
    body: "Dana ditahan Tanera, belum diteruskan ke penjual. Barter tanpa penyeimbang melewati tahap ini.",
  },
  {
    title: "Antar dengan saran cuaca",
    body: "Prakiraan di rute dibaca sebelum berangkat, lalu jadi saran pengemasan.",
  },
  {
    title: "Konfirmasi dan beri ulasan",
    body: "Setelah barang diperiksa, dana diteruskan dan pembeli memberi penilaian.",
  },
] as const;

export const howItWorksImage = noImage(
  "Rangkaian layar aplikasi: katalog, kartu kesepakatan, dan indikator pengantaran.",
);

/* --- Fitur ---------------------------------------------------------------- */

/**
 * Setiap fitur dirender sebagai section tersendiri dengan ruang gambar,
 * berselang-seling kiri-kanan.
 *
 * `id` dipakai sebagai target navigasi header — jangan diubah tanpa
 * memperbarui `guestNav` di lib/config/nav.ts.
 */
export type FeatureItem = {
  id: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  body: string;
  /** Maksimum tiga poin. Lebih dari itu bagian ini jadi padat lagi. */
  points: readonly string[];
  image: ImageSlotData;
};

export const features: readonly FeatureItem[] = [
  {
    id: "jual-beli",
    icon: Banknote,
    eyebrow: "Jual-Beli",
    title: "Uang ditahan sampai barang Anda terima",
    body: "Pembayaran tidak langsung berpindah ke penjual. Tanera menahannya sampai Anda memeriksa barang dan menekan konfirmasi.",
    points: [
      "Harga dibekukan saat kesepakatan dikunci",
      "Tiga hari untuk memeriksa sebelum dana diteruskan",
      "Riwayat setiap pergerakan dana bisa ditelusuri",
    ],
    image: noImage("Layar ringkasan pembayaran dengan status dana ditahan."),
  },
  {
    id: "barter",
    icon: Repeat,
    eyebrow: "Barter",
    title: "Tukar panen tanpa uang sama sekali",
    body: "Nilai kedua sisi dihitung dari acuan harga. Kalau timpang, Anda diberi satu saran penyeimbang yang bisa diterapkan sekali tekan.",
    points: [
      "Dasar perhitungan selalu ditampilkan, bukan kotak hitam",
      "Saran penyeimbang: ubah jumlah, tambah barang, atau uang kecil",
      "Putusan AI bersifat saran — keputusan tetap milik Anda berdua",
    ],
    image: noImage("Panel penilaian barter: nilai dua sisi, selisih, dan saran."),
  },
  {
    id: "dokter-tanaman",
    icon: ScanLine,
    eyebrow: "Dokter Tanaman",
    title: "Foto daunnya, dapat tiga langkah organik",
    body: "Kenali penyakit tanaman langsung dari foto, lengkap dengan dugaan penyebab dan penanganan yang bisa dikerjakan hari ini.",
    points: [
      "Langkahnya organik dan bisa dibalik, tanpa bahan berizin khusus",
      "Kalau AI kurang yakin, ia bilang kurang yakin",
      "Hasilnya bisa dikirim ke forum sekali tekan",
    ],
    image: noImage("Hasil diagnosis: foto daun, nama kondisi, dan tiga langkah."),
  },
  {
    id: "cuaca",
    icon: CloudRain,
    eyebrow: "Logistik",
    title: "Sayur tidak rusak di jalan karena hujan",
    body: "Prakiraan cuaca di titik pengirim dan penerima dibaca sebelum barang berangkat, lalu diterjemahkan jadi saran pengemasan.",
    points: [
      "Saran menyesuaikan jenis barang, bukan satu nasihat untuk semua",
      "Sumber dan waktu data cuaca selalu dicantumkan",
      "Tanpa data cuaca, saran tetap muncul dan ditandai apa adanya",
    ],
    image: noImage("Kartu saran logistik dengan ringkasan cuaca rute."),
  },
  {
    id: "komunitas",
    icon: MessagesSquare,
    eyebrow: "Komunitas",
    title: "Pertanyaan yang dijawab, lalu tersimpan",
    body: "Tanya masalah atau bagikan tips. Jawaban warga tersimpan, jadi tetangga berikutnya tidak perlu bertanya ulang.",
    points: [
      "AI menjawab setelah 30 menit bila warga belum sempat",
      "Jawaban AI ditandai jelas, dan warga tetap bisa mengoreksi",
      "Weekly Hits menunjukkan hama yang sedang ramai di sekitar",
    ],
    image: noImage("Utas forum dengan jawaban warga dan satu jawaban bertanda AI."),
  },
  {
    id: "reputasi",
    icon: ShieldCheck,
    eyebrow: "Reputasi",
    title: "Kepercayaan yang bisa dilihat angkanya",
    body: "Trust Score dihitung dari kejujuran transaksi, kualitas barang, dan kontribusi di forum — bukan dari jumlah pengikut.",
    points: [
      "Ulasan tidak bisa diubah atau dihapus setelah dikirim",
      "Setiap perubahan skor punya catatan yang bisa ditelusuri",
      "Lencana diberikan otomatis saat ambangnya terpenuhi",
    ],
    image: noImage("Profil warga: Trust Score, rincian tiga komponen, dan lencana."),
  },
] as const;

/* --- Pengaman transaksi --------------------------------------------------- */

export const safeguards: readonly { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileSignature,
    title: "Dua tanda tangan",
    body: "Transaksi tidak berjalan sebelum kedua pihak menekan ACC.",
  },
  {
    icon: Lock,
    title: "Rekening bersama",
    body: "Dana ditahan sampai pembeli mengonfirmasi barang diterima.",
  },
  {
    icon: ShieldCheck,
    title: "Ulasan permanen",
    body: "Sekali dikirim, ulasan tidak dapat diubah atau dihapus.",
  },
  {
    icon: Sprout,
    title: "Lokasi tidak diumbar",
    body: "Yang terlihat hanya area perkiraan, bukan alamat Anda.",
  },
] as const;

/* --- Tentang -------------------------------------------------------------- */

export const about = {
  heading: "Kenapa Tanera dibuat",
  lead: "Di banyak gang kota, pangan sebenarnya sudah tumbuh. Yang tidak ada adalah cara memindahkannya ke tetangga yang membutuhkannya.",
  body: "Tanera tidak mencoba menjadi pasar besar. Ia membuat satu hal kecil berjalan rapi: dua tetangga yang belum saling kenal bisa bertransaksi tanpa percaya buta.",
  image: noImage("Suasana gang dengan deretan pot dan polybag di depan rumah warga."),
  principles: [
    {
      title: "Setiap pengguna setara",
      body: "Tidak ada akun penjual terpisah. Orang yang sama bisa menjual pagi ini dan membeli nanti sore.",
    },
    {
      title: "Barter bukan fitur tempelan",
      body: "Punya alur, penilaian, dan dokumen kesepakatannya sendiri — setara dengan jual-beli.",
    },
    {
      title: "AI menjelaskan, bukan memutuskan",
      body: "Nilai tukar dihitung kode supaya bisa diaudit. AI menerjemahkannya ke bahasa yang mudah dipahami.",
    },
  ],
} as const;

/* --- Mitra (DUMMY) -------------------------------------------------------- */

export type Partner = {
  name: string;
  role: string;
  logo: ImageSlotData;
};

export const partners: readonly Partner[] = [
  {
    name: "Kelompok Tani Kota (contoh)",
    role: "Pendampingan budidaya",
    logo: noImage("Logo Kelompok Tani Kota"),
  },
  {
    name: "Bank Sampah Warga (contoh)",
    role: "Pengolahan kompos",
    logo: noImage("Logo Bank Sampah Warga"),
  },
  {
    name: "Koperasi RW (contoh)",
    role: "Distribusi lingkungan",
    logo: noImage("Logo Koperasi RW"),
  },
  {
    name: "Penyuluh Pertanian (contoh)",
    role: "Validasi materi edukasi",
    logo: noImage("Logo Penyuluh Pertanian"),
  },
  {
    name: "Komunitas Hidroponik (contoh)",
    role: "Pelatihan warga",
    logo: noImage("Logo Komunitas Hidroponik"),
  },
] as const;

/* --- Testimoni (DUMMY) ---------------------------------------------------- */

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  avatar: ImageSlotData;
};

export const testimonials: readonly Testimonial[] = [
  {
    quote:
      "Dulu cabai saya sering terbuang karena panennya barengan. Sekarang habis ditukar telur sama tetangga gang sebelah.",
    name: "Bu Sri (contoh)",
    role: "Menanam di 12 pot, Tembalang",
    avatar: noImage("Foto Bu Sri"),
  },
  {
    quote:
      "Yang bikin saya berani transfer ke orang yang belum pernah ketemu itu uangnya ditahan dulu.",
    name: "Rizky (contoh)",
    role: "Pekerja kantor, Banyumanik",
    avatar: noImage("Foto Rizky"),
  },
  {
    quote:
      "Pertanyaan soal kutu putih itu muncul tiap musim. Enaknya di sini jawabannya tersimpan.",
    name: "Pak Dedi (contoh)",
    role: "Ketua RW, 20 tahun bertani",
    avatar: noImage("Foto Pak Dedi"),
  },
] as const;

/* --- Peta sebaran (DUMMY) ------------------------------------------------- */

/**
 * Titik pada peta sebaran.
 *
 * Koordinat sengaja dibulatkan ke area, bukan alamat — sama seperti
 * perilaku aplikasi yang sebenarnya (SPEC.md §9.9). Setelah katalog hidup,
 * ganti sumbernya dengan hasil `nearby_listings()`.
 */
export type CoverageArea = {
  area: string;
  lat: number;
  lng: number;
  listings: number;
};

export const coverageCenter = { lat: -7.0255, lng: 110.4381, zoom: 12 } as const;

export const coverageAreas: readonly CoverageArea[] = [
  { area: "Tembalang", lat: -7.0513, lng: 110.4402, listings: 6 },
  { area: "Banyumanik", lat: -7.0649, lng: 110.4272, listings: 4 },
  { area: "Pedurungan", lat: -6.9924, lng: 110.4633, listings: 3 },
  { area: "Gunungpati", lat: -7.0792, lng: 110.3764, listings: 3 },
  { area: "Candisari", lat: -7.0239, lng: 110.4211, listings: 2 },
  { area: "Semarang Tengah", lat: -6.9789, lng: 110.4203, listings: 2 },
] as const;
