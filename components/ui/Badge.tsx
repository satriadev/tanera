import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Badge sistem — mengikuti pakem.png §Badges.
 *
 * Memakai `text-label` (12 px, uppercase, jarak huruf 0,05em), satu-satunya
 * tempat huruf kapital penuh diizinkan di Tanera selain label kolom tabel.
 *
 * Badge menyampaikan STATUS, bukan hiasan. Kalau sebuah badge tidak
 * memberi tahu pembaca sesuatu yang belum ia ketahui dari teks di
 * sekitarnya, hapus badge-nya.
 *
 * Untuk tipe transaksi (Dijual / Barter) jangan pakai komponen ini —
 * ada `<TradeModeLabel>` yang sudah membawa ikon wajibnya.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-label uppercase [&_svg]:size-3",
  {
    variants: {
      tone: {
        default: "border-border-strong bg-surface-muted text-muted-foreground",
        primary: "border-brand-200 bg-surface-brand text-surface-brand-foreground",
        accent: "border-clay-200 bg-barter-soft text-barter-strong",
        success: "border-success/25 bg-success-soft text-success",
        warning: "border-warning/30 bg-warning-soft text-foreground",
        danger: "border-danger/25 bg-danger-soft text-danger",
        info: "border-info/25 bg-info-soft text-info",
      },
    },
    defaultVariants: { tone: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
