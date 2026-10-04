import { AppShell } from "@/components/layout/AppShell";
import { countUnreadThreads } from "@/features/chat";
import { countUnreadNotifications } from "@/features/notification";
import { requireUserPage } from "@/lib/auth/guards";

/**
 * Kerangka pengguna — seluruh rute aplikasi ada di dalam grup ini.
 *
 * Penjaga di layout hanya `requireUserPage` (🔒 login). Tingkat yang lebih
 * ketat dipasang per halaman sesuai kolom Akses SPEC.md §4.4:
 *
 *   🔒 login            forum, dokter tanaman, pengaturan (AUTH-02)
 *   🧭 + onboarding      beranda, katalog, kebunku (termasuk tambah/ubah
 *                        listing), barter, obrolan, transaksi
 *
 * Tambah listing dan barter sengaja 🧭, bukan ✉️: listing dari pengguna
 * tanpa titik lokasi tidak akan pernah muncul di katalog.
 *
 * Pengguna yang belum onboarding dialihkan ke `/onboarding` (grup
 * `(onboarding)`, di luar kerangka ini, jadi tidak ada pengalihan berputar).
 *
 * Jumlah belum dibaca dihitung di sini SEKALI lalu diteruskan ke `AppShell`,
 * bukan di dalam komponen navigasi, supaya sidebar dan bottom bar tidak
 * mengulang kueri yang sama.
 */
export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUserPage();
  const [unreadThreads, unreadNotifications] = await Promise.all([
    countUnreadThreads(),
    countUnreadNotifications(),
  ]);

  return (
    <AppShell
      user={user}
      unread={{ "/obrolan": unreadThreads, "/notifikasi": unreadNotifications }}
    >
      {children}
    </AppShell>
  );
}
