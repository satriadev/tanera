import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Compass,
  House,
  MessageCircle,
  MessagesSquare,
  Receipt,
  ScanLine,
  Settings,
  Sprout,
  User,
} from "lucide-react";

/**
 * Definisi navigasi untuk tiga kerangka halaman — SPEC.md §4.8.
 *
 *   guest : pengunjung belum masuk (landing + legal)
 *   user  : aplikasi — sidebar di desktop, bottom bar di mobile
 *   auth  : masuk/daftar, tanpa navigasi sama sekali
 */

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Penjelasan satu baris; dipakai di sidebar desktop. */
  description?: string;
  /** Menampilkan jumlah belum dibaca di samping label. */
  showUnreadCount?: boolean;
};

/* --- Guest ---------------------------------------------------------------- */

/**
 * Tautan header landing. Semuanya ke bagian pada halaman yang sama.
 *
 * Enam item adalah batasnya. Header yang lebih panjang mulai menekan tombol
 * Masuk/Daftar di kanan pada layar 1024 px — dan itu dua tautan yang paling
 * penting di halaman ini.
 *
 * `#komunitas` menunjuk ke section fitur forum; id-nya didefinisikan di
 * `features` pada lib/content/landing.ts.
 */
export const guestNav: readonly { label: string; href: string }[] = [
  { label: "Cara Kerja", href: "/#cara-kerja" },
  { label: "Fitur", href: "/#fitur" },
  { label: "Komunitas", href: "/#komunitas" },
  { label: "Panen Terkini", href: "/#panen" },
  { label: "Sebaran", href: "/#sebaran" },
  { label: "Tentang", href: "/#tentang" },
] as const;

export const guestFooterNav: readonly {
  title: string;
  links: readonly { label: string; href: string }[];
}[] = [
  {
    title: "Produk",
    links: [
      { label: "Cara kerja", href: "/#cara-kerja" },
      { label: "Fitur", href: "/#fitur" },
      { label: "Panen terkini", href: "/#panen" },
      { label: "Peta sebaran", href: "/#sebaran" },
    ],
  },
  {
    title: "Tanera",
    links: [
      { label: "Tentang kami", href: "/#tentang" },
      { label: "Mitra", href: "/#mitra" },
      { label: "Cerita warga", href: "/#cerita" },
      { label: "Kontak", href: "/#kontak" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Ketentuan layanan", href: "/legal/ketentuan" },
      { label: "Kebijakan privasi", href: "/legal/privasi" },
    ],
  },
] as const;

/* --- User ----------------------------------------------------------------- */

/**
 * Navigasi utama aplikasi — LIMA item, tetap.
 *
 * Lima adalah batas yang masih nyaman dijangkau ibu jari pada bottom bar.
 * Menambah item keenam adalah keputusan produk, bukan keputusan
 * implementasi (lihat CLAUDE.md §Tanya Dulu).
 */
export const mainNav: readonly NavItem[] = [
  {
    label: "Beranda",
    href: "/beranda",
    icon: House,
    description: "Ringkasan aktivitas dan yang perlu ditindaklanjuti",
  },
  {
    label: "Eksplorasi",
    href: "/jelajah",
    icon: Compass,
    description: "Katalog panen tetangga di sekitar Anda",
  },
  {
    label: "Kebunku",
    href: "/panen",
    icon: Sprout,
    description: "Listing dan inventaris milik Anda",
  },
  {
    label: "Komunitas",
    href: "/forum",
    icon: MessagesSquare,
    description: "Tanya dan berbagi pengetahuan",
    showUnreadCount: true,
  },
  {
    label: "Pesan",
    href: "/obrolan",
    icon: MessageCircle,
    description: "Ruang negosiasi dengan tetangga",
    showUnreadCount: true,
  },
] as const;

/**
 * Tautan sekunder di sidebar desktop.
 *
 * Tidak muncul di bottom bar: kelima item utama sudah memenuhi lebar layar
 * ponsel. Di mobile semuanya dijangkau lewat menu akun di topbar.
 */
export const secondaryNav: readonly NavItem[] = [
  { label: "Transaksi", href: "/transaksi", icon: Receipt },
  { label: "Dokter Tanaman", href: "/dokter-tanaman", icon: ScanLine },
  { label: "Notifikasi", href: "/notifikasi", icon: Bell, showUnreadCount: true },
] as const;

export const accountNav: readonly {
  label: string;
  href: string;
  icon: LucideIcon;
}[] = [
  { label: "Profil Saya", href: "/profil", icon: User },
  { label: "Transaksi", href: "/transaksi", icon: Receipt },
  { label: "Pengaturan", href: "/pengaturan", icon: Settings },
] as const;

export const settingsNav: readonly { label: string; href: string }[] = [
  { label: "Profil", href: "/pengaturan/profil" },
  { label: "Lokasi & Privasi", href: "/pengaturan/lokasi" },
  { label: "Pembayaran", href: "/pengaturan/pembayaran" },
  { label: "Notifikasi", href: "/pengaturan/notifikasi" },
  { label: "Keamanan", href: "/pengaturan/keamanan" },
] as const;

/**
 * Aksi utama mengapung (FAB). Satu per rute, atau tidak ada.
 * Kunci adalah awalan rute; pencocokan memakai awalan terpanjang.
 */
export const primaryActionByRoute: Readonly<
  Record<string, { label: string; href: string }>
> = {
  "/panen": { label: "Tambah Panen", href: "/panen/baru" },
  "/forum": { label: "Buat Kiriman", href: "/forum/baru" },
} as const;
