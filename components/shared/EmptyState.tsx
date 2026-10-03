import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * Keadaan kosong — SPEC.md §7.6.
 *
 * Satu judul, satu kalimat penjelasan, satu aksi utama, opsional satu tautan
 * sekunder. Tanpa ilustrasi, tanpa emoji, tanpa maskot, tanpa teks berlagak
 * lucu. Keadaan kosong tanpa ilustrasi adalah pilihan yang benar, bukan versi
 * kurang jadi.
 */

type Action = { label: string; href: string };

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: Action;
  secondaryAction?: Action;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-4 py-10 text-center",
        className,
      )}
    >
      {Icon ? <Icon className="size-6 text-muted-foreground" aria-hidden="true" /> : null}

      <h2 className="text-h3">{title}</h2>
      <p className="max-w-prose text-sm text-muted-foreground">{description}</p>

      {action || secondaryAction ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          {action ? (
            <Button asChild size="lg">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ) : null}
          {secondaryAction ? (
            <Button asChild variant="link">
              <Link href={secondaryAction.href}>{secondaryAction.label}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
