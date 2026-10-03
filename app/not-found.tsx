import Link from "next/link";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-h1">Halaman tidak ditemukan</h1>
      <p className="max-w-prose text-sm text-muted-foreground">
        Tautan mungkin salah, atau halamannya sudah dipindahkan. Bisa juga halaman ini
        memang bukan untuk akun Anda.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/">Ke beranda</Link>
        </Button>
        <Button asChild variant="link">
          <Link href="/jelajah">Buka katalog</Link>
        </Button>
      </div>
    </div>
  );
}
