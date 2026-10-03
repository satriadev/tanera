import { AppShell } from "@/components/layout/AppShell";
import { countUnreadThreads } from "@/features/chat";
import { countUnreadNotifications } from "@/features/notification";
import { requireOnboardedPage } from "@/lib/auth/guards";

/**
 * Kerangka pengguna — seluruh rute aplikasi ada di dalam grup ini.
 *
 * Penjaga `requireOnboardedPage`: pengguna yang belum menyelesaikan
 * onboarding dialihkan ke `/onboarding` (grup `(onboarding)`, di luar
 * kerangka ini, jadi tidak ada pengalihan berputar).
 *
 * Jumlah belum dibaca dihitung di sini SEKALI lalu diteruskan ke `AppShell`,
 * bukan di dalam komponen navigasi, supaya sidebar dan bottom bar tidak
 * mengulang kueri yang sama.
 */
export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireOnboardedPage();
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
