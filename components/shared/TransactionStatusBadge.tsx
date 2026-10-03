import {
  Banknote,
  CircleCheck,
  CircleX,
  FileSignature,
  Lock,
  MessageCircle,
  Repeat,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { Badge, type BadgeProps } from "@/components/ui/Badge";
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from "@/lib/copy";
import { cn } from "@/lib/utils";
import type { TransactionStatus, TransactionType } from "@/types/domain";

/**
 * Status transaksi — warna + teks + ikon sekaligus (SPEC.md §7.3).
 *
 * Nada mengikuti makna warna §7.2: kuning untuk tahap yang menunggu tindakan
 * seseorang, hijau brand untuk tahap yang berjalan normal, hijau sukses untuk
 * selesai, merah untuk dibatalkan. Ikon mengikuti tabel §7.8 — satu konsep,
 * satu ikon.
 */

type Tone = NonNullable<BadgeProps["tone"]>;

const STATUS_META: Record<TransactionStatus, { tone: Tone; icon: LucideIcon }> = {
  negotiating: { tone: "default", icon: MessageCircle },
  agreement_pending: { tone: "warning", icon: FileSignature },
  agreement_signed: { tone: "primary", icon: FileSignature },
  awaiting_payment: { tone: "warning", icon: Lock },
  paid_in_escrow: { tone: "primary", icon: Lock },
  preparing: { tone: "primary", icon: Truck },
  in_transit: { tone: "primary", icon: Truck },
  arrived: { tone: "warning", icon: Truck },
  received: { tone: "success", icon: CircleCheck },
  completed: { tone: "success", icon: CircleCheck },
  cancelled: { tone: "danger", icon: CircleX },
};

export function TransactionStatusBadge({
  status,
  className,
}: {
  status: TransactionStatus;
  className?: string;
}) {
  const { tone, icon: Icon } = STATUS_META[status];

  return (
    <Badge tone={tone} className={cn("w-max", className)}>
      <Icon aria-hidden="true" />
      {TRANSACTION_STATUS_LABELS[status]}
    </Badge>
  );
}

/**
 * Jenis transaksi — `Jual-Beli` atau `Barter`.
 *
 * Berbeda dari `TradeModeLabel` (tipe LISTING, bisa `Bisa Keduanya`):
 * sebuah transaksi selalu tepat satu jenis. Warnanya sama dengan label tipe
 * listing agar hijau = jual-beli dan tanah liat = barter tetap konsisten.
 */
export function TransactionTypeLabel({
  type,
  className,
}: {
  type: TransactionType;
  className?: string;
}) {
  const Icon = type === "sale" ? Banknote : Repeat;

  return (
    <span
      className={cn(
        "inline-flex w-max items-center gap-1 rounded-sm border px-2 py-0.5 text-caption",
        type === "sale"
          ? "border-brand-200 bg-surface-brand text-surface-brand-foreground"
          : "border-clay-200 bg-barter-soft text-barter-strong",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {TRANSACTION_TYPE_LABELS[type]}
    </span>
  );
}
