/**
 * Identitas produk. Teks di sini muncul di metadata dan di beberapa tempat UI.
 * Jangan menyalin nama atau deskripsi produk ke tempat lain — impor dari sini.
 */
export const siteConfig = {
  name: "Tanera",
  description:
    "Ekosistem pangan hiperlokal untuk warga kota: jual-beli dan barter hasil panen antar-tetangga, dengan kesepakatan digital dan pendampingan AI.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "id-ID",
  timeZone: "Asia/Jakarta",
  currency: "IDR",
} as const;

export type SiteConfig = typeof siteConfig;
