"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";

/**
 * Batas error global.
 *
 * Menampilkan pesan dari `lib/errors.ts` bila error berasal dari `AppError`
 * (lapisan kueri melempar itu). Untuk error lain, pesan umum — isi
 * `error.message` tidak ditampilkan karena bisa memuat detail teknis atau
 * nama tabel.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string; code?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Sentry dipasang pada fase M4; sementara cukup ke konsol peramban.
    console.error("Terjadi error pada batas rute", error.digest ?? error.message);
  }, [error]);

  const code = error.code as ErrorCode | undefined;
  const message =
    code && code in ERROR_MESSAGES ? ERROR_MESSAGES[code] : ERROR_MESSAGES.UNKNOWN;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <TriangleAlert className="size-6 text-danger" aria-hidden="true" />
      <h1 className="text-h1">Ada yang tidak berjalan</h1>
      <p className="max-w-prose text-sm text-muted-foreground">{message}</p>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" onClick={reset}>
          Coba lagi
        </Button>
        <Button asChild variant="link">
          <Link href="/beranda">Ke beranda</Link>
        </Button>
      </div>
    </div>
  );
}
