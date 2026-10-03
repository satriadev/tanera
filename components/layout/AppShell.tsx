import Link from "next/link";
import { Bell, ScanLine, Search } from "lucide-react";

import { AccountMenu } from "@/components/layout/AccountMenu";
import { Logo } from "@/components/layout/Logo";
import { BottomNav, SidebarNav, type UnreadCounts } from "@/components/layout/MainNav";
import { PrimaryActionButton } from "@/components/layout/PrimaryActionButton";
import { TrustScore } from "@/components/shared/TrustScore";
import { Button } from "@/components/ui/Button";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Kerangka aplikasi untuk pengguna yang sudah masuk.
 *
 *   ≥ 1024 px                      < 1024 px
 *   ┌────────┬──────────────┐      ┌──────────────┐
 *   │        │ Topbar       │      │ Topbar       │
 *   │ Side   ├──────────────┤      ├──────────────┤
 *   │ bar    │              │      │              │
 *   │ 256 px │ Konten       │      │ Konten       │
 *   │        │ max-w-6xl    │      │        [FAB] │
 *   │        │              │      ├──────────────┤
 *   └────────┴──────────────┘      │ Bottom bar   │
 *                                  └──────────────┘
 *
 * Topbar menempel dengan garis tepi, bukan `backdrop-blur` — lihat daftar
 * larangan di SPEC.md §7.11.
 */
export function AppShell({
  user,
  unread,
  children,
}: {
  user: SessionUser;
  /** Jumlah belum dibaca per rute. Kosong sampai modulnya dikerjakan. */
  unread?: UnreadCounts;
  children: React.ReactNode;
}) {
  const displayName = user.fullName ?? "Warga Tanera";

  return (
    <div className="min-h-dvh bg-background">
      {/* Topbar */}
      <header className="sticky top-0 z-sticky h-topbar border-b border-border bg-surface">
        <div className="mx-auto flex h-full max-w-[90rem] items-center gap-3 px-4 md:px-6">
          <Link
            href="/beranda"
            className="shrink-0 rounded-md focus-visible:outline-none"
          >
            <Logo />
          </Link>

          {/* Pintasan pencarian katalog — hanya desktop; di mobile
              pencarian ada di dalam halaman Eksplorasi. */}
          <Button
            asChild
            variant="secondary"
            className="ml-6 hidden h-control-sm w-72 justify-start gap-2 px-3 text-muted-foreground lg:inline-flex"
          >
            <Link href="/jelajah">
              <Search className="size-4" aria-hidden="true" />
              Cari panen di sekitar…
            </Link>
          </Button>

          <div className="ml-auto flex items-center gap-1">
            <Button
              asChild
              variant="ghost"
              size="icon-sm"
              aria-label="Dokter Tanaman"
              className="hidden sm:inline-flex"
            >
              <Link href="/dokter-tanaman">
                <ScanLine className="size-5" aria-hidden="true" />
              </Link>
            </Button>

            <Button asChild variant="ghost" size="icon-sm" aria-label="Notifikasi">
              <Link href="/notifikasi">
                <Bell className="size-5" aria-hidden="true" />
              </Link>
            </Button>

            <AccountMenu
              fullName={displayName}
              username={user.username}
              avatarUrl={user.avatarUrl}
              isModerator={user.role === "moderator"}
            />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[90rem]">
        {/* Sidebar — 3.5rem adalah tinggi topbar (spacing.topbar) */}
        <aside className="sticky top-topbar hidden h-[calc(100dvh-4rem)] w-sidebar shrink-0 flex-col border-r border-border px-3 py-6 lg:flex">
          <SidebarNav unread={unread} />

          {/* Ringkasan reputasi di kaki sidebar: terlihat terus tanpa
              menambah item navigasi. */}
          <Link
            href={user.username ? `/profil/${user.username}` : "/pengaturan/profil"}
            className="mt-auto rounded-lg border border-border bg-surface p-3 transition-colors hover:border-border-strong"
          >
            <p className="text-label uppercase text-muted-foreground">Reputasi Anda</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="truncate text-sm">{displayName}</span>
              <TrustScore score={user.trustScore} />
            </div>
          </Link>
        </aside>

        {/* Konten — padding bawah memberi ruang untuk bottom bar dan FAB */}
        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 md:px-6 lg:pb-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <BottomNav unread={unread} />
      <PrimaryActionButton />
    </div>
  );
}
