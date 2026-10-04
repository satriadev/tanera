import Link from "next/link";
import { FileSignature, Lock, ShieldCheck } from "lucide-react";

import { Logo } from "@/components/layout/Logo";
import { siteConfig } from "@/lib/config/site";

/**
 * Kerangka autentikasi.
 *
 * Dua kolom di desktop: formulir di kiri, pengingat singkat alasan Tanera
 * aman di kanan. Di mobile kolom kanan disembunyikan — pada layar sempit,
 * yang dibutuhkan orang yang sedang masuk hanyalah kolom isian.
 *
 * TANPA penjaga akses. Rute di dalam grup ini punya kebutuhan berbeda:
 * `/auth/masuk` mengalihkan yang sudah masuk, sedangkan `/auth/ubah-password`
 * justru MEMBUTUHKAN sesi karena dibuka dari tautan reset. Masing-masing
 * halaman memasang penjaganya sendiri lewat `lib/auth/guards.ts`.
 *
 * Halaman-halamannya sendiri dikerjakan tim produk; di sini hanya
 * kerangkanya. Formulir siap pakai ada di `features/auth`.
 */

const ASSURANCES = [
  {
    icon: FileSignature,
    title: "Kesepakatan dua tanda tangan",
    body: "Transaksi tidak berjalan sebelum kedua pihak menyetujui detailnya.",
  },
  {
    icon: Lock,
    title: "Rekening bersama",
    body: "Pembayaran ditahan sampai Anda mengonfirmasi barang diterima.",
  },
  {
    icon: ShieldCheck,
    title: "Lokasi tidak diumbar",
    body: "Warga lain hanya melihat area perkiraan, bukan alamat Anda.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background lg:grid lg:grid-cols-2">
      {/* Kolom formulir */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-topbar items-center px-4 md:px-6">
          <Link href="/" className="rounded-md focus-visible:outline-none">
            <Logo />
          </Link>
        </header>

        <main className="flex flex-1 items-start justify-center px-4 py-8">
          <div className="w-full max-w-sm">{children}</div>
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-4 px-4 py-6 text-caption text-muted-foreground">
          <Link href="/legal/ketentuan" className="hover:underline">
            Ketentuan layanan
          </Link>
          <Link href="/legal/privasi" className="hover:underline">
            Kebijakan privasi
          </Link>
        </footer>
      </div>

      {/* Kolom pengingat — desktop saja */}
      <aside className="hidden border-l border-border bg-surface-brand lg:flex lg:flex-col lg:justify-center lg:px-12">
        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-h2 text-surface-brand-foreground">
              Bertransaksi dengan tetangga, tanpa percaya buta
            </h2>
            <p className="text-body text-muted-foreground">
              {siteConfig.name} menahan tiap langkah yang berisiko sampai kedua pihak
              sama-sama setuju.
            </p>
          </div>

          <dl className="space-y-5">
            {ASSURANCES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-3">
                <Icon
                  className="mt-0.5 size-5 shrink-0 text-surface-brand-foreground"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <dt className="text-body-strong">{title}</dt>
                  <dd className="text-sm text-muted-foreground">{body}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </aside>
    </div>
  );
}
