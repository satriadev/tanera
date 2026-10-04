import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  TransactionStatusBadge,
  TransactionTypeLabel,
} from "@/components/shared/TransactionStatusBadge";
import { formatDateTime } from "@/lib/date";

import type { TransactionDetail } from "../types";

/**
 * Kepala halaman transaksi: tautan kembali, jenis + status, judul, nomor
 * transaksi. Dipakai juga oleh halaman turunan (kesepakatan, bayar,
 * pengantaran, ulasan) dengan `backHref` berbeda.
 */
export function TransactionHeader({
  transaction,
  title,
  backHref = "/transaksi",
  backLabel = "Semua transaksi",
}: {
  transaction: Pick<
    TransactionDetail,
    "id" | "type" | "status" | "listing" | "viewerRole" | "createdAt"
  >;
  /** Judul halaman. Bawaan: judul listing. */
  title?: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="space-y-3">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <TransactionTypeLabel type={transaction.type} />
        <TransactionStatusBadge status={transaction.status} />
      </div>

      <div className="space-y-1">
        <h1 className="text-h1">{title ?? transaction.listing.title}</h1>
        <p className="text-sm text-muted-foreground">
          {transaction.viewerRole === "supplier"
            ? "Anda sebagai penjual"
            : "Anda sebagai pembeli"}
          {" · "}No. {shortId(transaction.id)}
          {" · "}dibuat {formatDateTime(transaction.createdAt)}
        </p>
      </div>
    </header>
  );
}

/** Nomor transaksi yang dapat diucapkan: 8 karakter terakhir, huruf besar. */
export function shortId(id: string): string {
  return id.replace(/-/g, "").slice(-8).toUpperCase();
}
