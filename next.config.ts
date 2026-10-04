import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Akar project ditetapkan eksplisit. Tanpa ini, Turbopack ikut membaca
  // lockfile di direktori induk dan memberi peringatan pada setiap build.
  turbopack: {
    root: path.resolve(import.meta.dirname),
  },

  /**
   * Cache Components (`cacheComponents: true`) dimatikan — sengaja.
   *
   * Dengan fitur itu aktif, setiap rute yang membaca cookie sesi gagal saat
   * prerender kecuali diberi penanda khusus per halaman. Hampir seluruh rute
   * Tanera bergantung pada sesi dan lokasi pengguna, jadi penandaan itu akan
   * dibutuhkan di hampir semua tempat — friksi tanpa manfaat.
   *
   * Strategi cache Tanera adalah `revalidate` per rute + `revalidatePath` dari
   * Server Action (SPEC.md §6.11), bukan `"use cache"`. Bila nanti ingin
   * beralih ke Cache Components, itu perubahan arsitektur tersendiri.
   */
  // cacheComponents: true,

  experimental: {
    serverActions: {
      // Gambar obrolan dikirim sebagai data URL ≤ 2 MB (sudah dikompresi di
      // klien); base64 menambah ±⅓ ukuran. Batas bawaan 1 MB terlalu kecil.
      bodySizeLimit: "3mb",
    },
  },

  images: {
    // Foto panen, avatar, dan gambar forum dilayani dari Supabase Storage.
    // Host-nya ditambahkan saat bucket dibuat, agar tidak membuka wildcard.
    remotePatterns: [],
  },
};

export default nextConfig;
