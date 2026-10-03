import Link from "next/link";
import { CircleCheck, FileSignature, Hourglass, Repeat } from "lucide-react";

import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { Button } from "@/components/ui/Button";
import { DELIVERY_METHOD_LABELS } from "@/lib/copy";
import { formatDateTime, formatSmartTimestamp } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { DeliveryMethod, TransactionType } from "@/types/domain";

/**
 * Kartu kesepakatan yang tertanam di obrolan — DEAL-02, SPEC.md §9.2.
 *
 * Tiga keadaan, berurutan:
 *   `Menunggu persetujuan Anda` → `Menunggu <nama>` → `Disepakati kedua pihak`
 * ditambah `Diganti versi baru` untuk versi yang sudah direvisi.
 *
 * Kartu ini TIDAK memuat tombol ACC. Persetujuan hanya diberikan dari halaman
 * dokumen, setelah isi lengkapnya terbaca — kartu cukup mengantar ke sana.
 *
 * Presentasional murni: dapat dirender di Server maupun Client Component.
 */

export type AgreementCardItem = {
  /** `supplier` = barang dari pemilik listing; `buyer` = dari penawar. */
  side: "supplier" | "buyer";
  name: string;
  quantity: number;
  unit: string;
};

export type AgreementCardData = {
  transactionId: string;
  version: number;
  state: "pending_signatures" | "locked" | "superseded" | "cancelled" | "draft";
  type: TransactionType;
  items: AgreementCardItem[];
  /** Jual-beli: total harga. Barter: uang penyeimbang (0 bila tanpa). */
  amount: number;
  deliveryMethod: DeliveryMethod;
  scheduledAt: string | null;
  viewerSignedAt: string | null;
  counterpartName: string;
  counterpartSignedAt: string | null;
};

export function AgreementCard({
  agreement,
  className,
}: {
  agreement: AgreementCardData;
  className?: string;
}) {
  const href = `/transaksi/${agreement.transactionId}/kesepakatan`;
  const isLocked = agreement.state === "locked";
  const isSuperseded = agreement.state === "superseded";
  const isPending = agreement.state === "pending_signatures";
  const waitingForViewer = isPending && !agreement.viewerSignedAt;

  const status = isLocked
    ? { icon: CircleCheck, text: "Disepakati kedua pihak", tone: "text-success" }
    : isSuperseded
      ? {
          icon: Hourglass,
          text: "Diganti versi yang lebih baru",
          tone: "text-muted-foreground",
        }
      : waitingForViewer
        ? { icon: Hourglass, text: "Menunggu persetujuan Anda", tone: "text-foreground" }
        : {
            icon: Hourglass,
            text: `Menunggu ${agreement.counterpartName}`,
            tone: "text-foreground",
          };
  const StatusIcon = status.icon;

  const supplierItems = agreement.items.filter((item) => item.side === "supplier");
  const buyerItems = agreement.items.filter((item) => item.side === "buyer");

  return (
    <article
      className={cn(
        "w-full max-w-sm rounded-lg border bg-surface",
        isSuperseded ? "border-border opacity-70" : "border-border-strong",
        className,
      )}
      aria-label={`Kesepakatan versi ${agreement.version}`}
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <FileSignature className="size-4 text-primary" aria-hidden="true" />
        <p className="text-body-strong">Kesepakatan</p>
        <span className="ml-auto text-caption text-muted-foreground">
          Versi {agreement.version}
        </span>
      </header>

      <div className="space-y-3 px-4 py-3">
        {agreement.type === "sale" ? (
          <dl className="space-y-1 text-sm">
            {supplierItems.map((item) => (
              <div key={item.name} className="flex justify-between gap-3">
                <dt className="min-w-0 truncate text-muted-foreground">{item.name}</dt>
                <dd>
                  <Quantity value={item.quantity} unit={item.unit} />
                </dd>
              </div>
            ))}
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Total</dt>
              <dd>
                <Money amount={agreement.amount} />
              </dd>
            </div>
          </dl>
        ) : (
          <div className="space-y-2 text-sm">
            <ItemLine label="Dari pemilik barang" items={supplierItems} />
            <Repeat className="size-4 text-barter" aria-hidden="true" />
            <ItemLine label="Dari penawar" items={buyerItems} />
            {agreement.amount > 0 ? (
              <p className="text-muted-foreground">
                Uang penyeimbang <Money amount={agreement.amount} />
              </p>
            ) : null}
          </div>
        )}

        <p className="text-caption text-muted-foreground">
          {DELIVERY_METHOD_LABELS[agreement.deliveryMethod]}
          {agreement.scheduledAt ? ` · ${formatDateTime(agreement.scheduledAt)}` : null}
        </p>

        <p className={cn("flex items-center gap-2 text-sm font-medium", status.tone)}>
          <StatusIcon className="size-4 shrink-0" aria-hidden="true" />
          {status.text}
        </p>

        {isLocked ? (
          <ul className="space-y-0.5 text-caption text-muted-foreground">
            {agreement.viewerSignedAt ? (
              <li>Anda ACC {formatSmartTimestamp(agreement.viewerSignedAt)}</li>
            ) : null}
            {agreement.counterpartSignedAt ? (
              <li>
                {agreement.counterpartName} ACC{" "}
                {formatSmartTimestamp(agreement.counterpartSignedAt)}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      {!isSuperseded ? (
        <footer className="border-t border-border px-4 py-3">
          {isLocked ? (
            <Button asChild variant="secondary" size="sm" block>
              <Link href={`/transaksi/${agreement.transactionId}`}>Lihat Transaksi</Link>
            </Button>
          ) : (
            // Selalu sekunder: tombol primer satu-satunya di ruang obrolan ada
            // di panel konteks, bukan di setiap kartu.
            <Button asChild variant="secondary" size="sm" block>
              <Link href={href}>
                {waitingForViewer ? "Tinjau dan ACC" : "Lihat Dokumen"}
              </Link>
            </Button>
          )}
        </footer>
      ) : null}
    </article>
  );
}

function ItemLine({ label, items }: { label: string; items: AgreementCardItem[] }) {
  return (
    <div>
      <p className="text-caption text-muted-foreground">{label}</p>
      <ul>
        {items.map((item) => (
          <li key={item.name} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">{item.name}</span>
            <Quantity value={item.quantity} unit={item.unit} />
          </li>
        ))}
      </ul>
    </div>
  );
}
