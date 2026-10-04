import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { RelativeTime } from "@/components/shared/RelativeTime";
import {
  TransactionStatusBadge,
  TransactionTypeLabel,
} from "@/components/shared/TransactionStatusBadge";
import { cn } from "@/lib/utils";

import type { TransactionListItem } from "../types";

/**
 * Daftar transaksi. Setiap baris adalah satu tautan (bukan `<div onClick>`),
 * memuat kalimat langkah berikutnya agar pengguna tahu mana yang perlu
 * disentuh tanpa membuka satu per satu.
 */
export function TransactionList({ items }: { items: TransactionListItem[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id}>
          <TransactionRow item={item} />
        </li>
      ))}
    </ul>
  );
}

function TransactionRow({ item }: { item: TransactionListItem }) {
  const needsViewer = item.nextStep.actor === "viewer";

  return (
    <Link
      href={`/transaksi/${item.id}`}
      className={cn(
        "flex gap-3 rounded-lg border border-border bg-surface p-4 transition-shadow",
        "hover:border-border-strong hover:shadow-sm sm:gap-4 sm:p-5",
      )}
    >
      <ImageSlot
        image={{ src: item.listing.imagePath, alt: item.listing.title }}
        ratio="1/1"
        showHint={false}
        sizes="64px"
        className="size-14 shrink-0 sm:size-16"
      />

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <TransactionTypeLabel type={item.type} />
          <TransactionStatusBadge status={item.status} />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="min-w-0 truncate text-body-strong">{item.listing.title}</h3>
          {item.type === "sale" || item.totalAmount > 0 ? (
            <Money amount={item.totalAmount} className="text-sm" />
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground">
          {item.viewerRole === "supplier" ? "Pembeli" : "Penjual"}:{" "}
          {item.counterpart.fullName}
          {item.quantity !== null ? (
            <>
              {" · "}
              <Quantity value={item.quantity} unit={item.unit} className="font-normal" />
            </>
          ) : null}
        </p>

        <p
          className={cn(
            "text-sm",
            needsViewer ? "font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          {item.nextStep.text}
        </p>

        <RelativeTime value={item.updatedAt} />
      </div>

      <ChevronRight
        className="mt-1 size-5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}
