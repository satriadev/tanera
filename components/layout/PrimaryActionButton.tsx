"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";

import { primaryActionByRoute } from "@/lib/config/nav";

/**
 * Satu aksi utama mengapung, isinya berubah menurut rute aktif. Tidak pernah
 * dua FAB sekaligus, dan tidak ada FAB di rute yang tidak terdaftar
 * (SPEC.md §4.8).
 *
 * Hanya tampil di bawah 1024 px — di desktop aksinya ada di `PageHeader`.
 */
export function PrimaryActionButton() {
  const pathname = usePathname();

  // Pencocokan awalan terpanjang, agar `/panen/inventaris` memakai aksi
  // `/panen` dan bukan kebetulan cocok dengan rute lain.
  const match = Object.keys(primaryActionByRoute)
    .filter((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
    .sort((a, b) => b.length - a.length)[0];

  if (!match) return null;

  const action = primaryActionByRoute[match];

  return (
    <Link
      href={action.href}
      className="fixed bottom-20 right-4 z-sticky inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-md transition-colors hover:bg-primary-hover lg:hidden"
    >
      <Plus className="size-5" aria-hidden="true" />
      {action.label}
    </Link>
  );
}
