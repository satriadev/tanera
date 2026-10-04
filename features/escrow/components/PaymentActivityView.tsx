import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowDownLeft, ArrowUpRight, Banknote, Lock } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Money } from "@/components/shared/Money";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";

import type { PaymentActivity, PaymentActivityItem } from "../types";

/**
 * Riwayat dana di `/pengaturan/pembayaran`.
 *
 * Arah dana ditandai warna + teks + ikon: keluar (Anda membayar), ditahan
 * (kunci, menunggu konfirmasi penerimaan), masuk (dilepas ke Anda).
 */

const DIRECTION: Record<
  PaymentActivityItem["direction"],
  { label: string; icon: LucideIcon; tone: string }
> = {
  paid: { label: "Anda membayar", icon: ArrowUpRight, tone: "text-foreground" },
  held: { label: "Ditahan untuk Anda", icon: Lock, tone: "text-warning" },
  received: { label: "Diterima", icon: ArrowDownLeft, tone: "text-success" },
};

const PAYMENT_STATUS: Record<string, string> = {
  pending: "Menunggu pembayaran",
  paid: "Berhasil",
  failed: "Gagal",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan",
};

const METHOD: Record<string, string> = {
  qris: "QRIS",
  gopay: "GoPay",
  bank_transfer: "Transfer bank",
};

export function PaymentActivityView({ activity }: { activity: PaymentActivity }) {
  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Total label="Total dibayar" amount={activity.totals.paid} />
        <Total label="Masih ditahan untuk Anda" amount={activity.totals.held} />
        <Total label="Sudah diterima" amount={activity.totals.received} />
      </dl>

      {activity.items.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="Belum ada pergerakan dana"
          description="Pembayaran jual-beli dan uang penyeimbang barter akan tercatat di sini."
          action={{ label: "Jelajahi Panen", href: "/jelajah" }}
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {activity.items.map((item, index) => {
            const meta = DIRECTION[item.direction];
            const Icon = meta.icon;
            return (
              <li key={`${item.transactionId}-${item.direction}-${index}`}>
                <Link
                  href={`/transaksi/${item.transactionId}`}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary/20"
                >
                  <Icon
                    className={cn("mt-0.5 size-5 shrink-0", meta.tone)}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-medium">{item.listingTitle}</span>
                    <span className="block text-sm text-muted-foreground">
                      {meta.label} · {item.counterpartName}
                      {item.method ? ` · ${METHOD[item.method] ?? item.method}` : null}
                      {item.paymentStatus && item.paymentStatus !== "paid"
                        ? ` · ${PAYMENT_STATUS[item.paymentStatus] ?? item.paymentStatus}`
                        : null}
                    </span>
                    <RelativeTime value={item.at} className="block text-caption" />
                  </span>
                  <Money
                    amount={item.amount}
                    className={cn(
                      "shrink-0 text-sm font-semibold",
                      item.direction === "received" && "text-success",
                    )}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Total({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <Money amount={amount} className="text-h3" />
      </dd>
    </div>
  );
}
