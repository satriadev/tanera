import { AppShell } from "@/components/layout/AppShell";
import { requireVerifiedPage } from "@/lib/auth/guards";

/**
 * Kerangka pengguna — seluruh rute aplikasi ada di dalam grup ini.
 *
 * Penjaga berhenti pada `requireVerifiedPage`, belum `requireOnboardedPage`:
 * pemeriksaan onboarding mengalihkan ke `/onboarding`, dan rute itu belum
 * dibuat. Naikkan bersamaan dengan modul onboarding, jangan sebelumnya —
 * kalau tidak, pengguna baru akan dilempar ke halaman yang tidak ada.
 *
 * Jumlah belum dibaca (`unread`) sengaja belum diisi. Setelah tabel
 * `notifications` dan `chat_threads` hidup, hitung di sini satu kali lalu
 * teruskan ke `AppShell` — bukan di dalam komponen navigasi, supaya tidak
 * ada kueri ganda antara sidebar dan bottom bar.
 */
export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireVerifiedPage();

  return <AppShell user={user}>{children}</AppShell>;
}
