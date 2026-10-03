"use client";

import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { cn } from "@/lib/utils";

/**
 * Keadaan error — SPEC.md §6.9.
 *
 * Menampilkan pesan dari `lib/errors.ts`, bukan pesan teknis dari database
 * atau isi `Error.message` yang tidak dapat dibaca pengguna.
 */
export function ErrorState({
  code = "UNKNOWN",
  title = "Gagal memuat",
  onRetry,
  className,
}: {
  code?: ErrorCode;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-danger/20 bg-danger-soft px-4 py-10 text-center",
        className,
      )}
    >
      <TriangleAlert className="size-6 text-danger" aria-hidden="true" />
      <h2 className="text-h3">{title}</h2>
      <p className="max-w-prose text-sm text-muted-foreground">{ERROR_MESSAGES[code]}</p>
      {onRetry ? (
        <Button variant="secondary" size="lg" onClick={onRetry} className="mt-2">
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}
