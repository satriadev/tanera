"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { guestNav } from "@/lib/config/nav";
import { cn } from "@/lib/utils";

/**
 * Header pengunjung.
 *
 * Client Component karena menyimpan status menu mobile. Status sesi
 * dikirim dari layout sebagai properti — header tidak membaca sesi sendiri,
 * supaya tidak ada kueri tambahan di klien.
 */
export function GuestHeader({ isSignedIn }: { isSignedIn: boolean }) {
  const [open, setOpen] = React.useState(false);

  // Menutup menu ketika layar melebar melewati titik putus — kalau tidak,
  // panelnya tertinggal terbuka di belakang header desktop.
  React.useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const close = () => setOpen(false);
    query.addEventListener("change", close);
    return () => query.removeEventListener("change", close);
  }, []);

  // Mengunci gulir halaman saat menu mobile terbuka.
  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-[9999] border-b border-border bg-surface">
      <div className="mx-auto flex h-topbar max-w-6xl items-center gap-6 px-4 md:px-6">
        <Link
          href="/"
          className="shrink-0 rounded-md focus-visible:outline-none"
          onClick={() => setOpen(false)}
        >
          <Logo />
        </Link>

        {/* Navigasi desktop */}
        <nav aria-label="Navigasi utama" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {guestNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {isSignedIn ? (
            <Button asChild size="sm">
              <Link href="/beranda">Buka aplikasi</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/auth/masuk">Masuk</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/auth/daftar">Daftar</Link>
              </Button>
            </>
          )}

          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="menu-pengunjung"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {/* Panel menu mobile */}
      <div
        id="menu-pengunjung"
        hidden={!open}
        className={cn(
          "border-t border-border bg-surface lg:hidden",
          open && "animate-in fade-in slide-in-from-top-2",
        )}
      >
        <nav aria-label="Navigasi utama" className="mx-auto max-w-6xl px-4 py-3">
          <ul className="space-y-1">
            {guestNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-2.5 text-body text-foreground transition-colors hover:bg-surface-muted"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          {!isSignedIn ? (
            <div className="mt-3 border-t border-border pt-3">
              <Button asChild variant="secondary" block onClick={() => setOpen(false)}>
                <Link href="/auth/masuk">Masuk</Link>
              </Button>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
