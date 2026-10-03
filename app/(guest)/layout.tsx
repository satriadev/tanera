import { GuestFooter } from "@/components/layout/GuestFooter";
import { GuestHeader } from "@/components/layout/GuestHeader";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Kerangka pengunjung.
 *
 * Dipakai landing dan halaman legal — satu-satunya rute yang boleh dibuka
 * tanpa sesi. Sesi tetap dibaca di sini supaya tombol kanan atas berubah
 * menjadi "Buka aplikasi" bagi yang sudah masuk, alih-alih mengajak mereka
 * mendaftar ulang.
 *
 * Pengguna yang sudah masuk TIDAK dialihkan paksa ke `/beranda`: landing
 * juga berfungsi sebagai halaman informasi yang sah untuk dibuka kembali.
 */
export default async function GuestLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <GuestHeader isSignedIn={Boolean(user)} />
      <main className="flex-1">{children}</main>
      <GuestFooter />
    </div>
  );
}
