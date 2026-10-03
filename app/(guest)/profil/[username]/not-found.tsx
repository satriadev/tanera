import Link from "next/link";
import { UserX } from "lucide-react";
import type { Metadata } from "next";

import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Profil tidak ditemukan",
  robots: { index: false },
};

/**
 * 404 khusus untuk profil pengguna yang tidak ditemukan.
 * Tidak mengungkap apakah pengguna pernah ada atau tidak — hanya menyatakan
 * bahwa profil dengan username tersebut tidak tersedia.
 */
export default function ProfileNotFound() {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 px-4 py-20 text-center md:py-32">
      <UserX className="size-8 text-muted-foreground" aria-hidden="true" />
      <div className="space-y-1.5">
        <h1 className="text-h2">Profil tidak ditemukan</h1>
        <p className="text-sm text-muted-foreground">
          Tidak ada pengguna dengan nama tersebut, atau profil ini tidak tersedia untuk
          publik.
        </p>
      </div>
      <Button asChild variant="secondary" size="sm">
        <Link href="/">Kembali ke beranda</Link>
      </Button>
    </div>
  );
}
