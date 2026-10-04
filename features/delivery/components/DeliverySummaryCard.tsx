import Link from "next/link";
import { Truck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { DELIVERY_METHOD_LABELS, DELIVERY_STATUS_LABELS } from "@/lib/copy";

import type { DeliveryOverview } from "../types";
import { DeliveryMapPanel } from "./DeliveryMapPanel";
import { LogisticsAdviceCard } from "./LogisticsAdviceCard";

/**
 * Ringkasan pengantaran di halaman detail transaksi: status tiap arah, peta
 * posisi barang, dan Saran Logistik AI terbaru (LOG-05: "tetap dapat dibuka di halaman
 * transaksi"). Aksi pengantaran ada di halaman pengantaran.
 */
export function DeliverySummaryCard({ overview }: { overview: DeliveryOverview }) {
  const href = `/transaksi/${overview.transactionId}/pengantaran`;
  const advice = overview.deliveries.find((d) => d.advice)?.advice ?? null;
  // Satu peta saja di ringkasan: arah yang sedang berjalan, atau kiriman
  // untuk pengguna. Peta per arah ada di halaman pengantaran.
  const tracked =
    overview.deliveries.find((d) => d.status === "in_transit" && d.route) ??
    overview.deliveries.find((d) => !d.viewerIsSender && d.route) ??
    overview.deliveries.find((d) => d.route);

  return (
    <section
      aria-labelledby="ringkasan-pengantaran"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="ringkasan-pengantaran"
          className="flex items-center gap-2 text-body-strong"
        >
          <Truck className="size-4 text-primary" aria-hidden="true" />
          Pengantaran
        </h2>
        {overview.deliveries.length > 0 ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={href}>Buka Halaman Pengantaran</Link>
          </Button>
        ) : null}
      </div>

      {overview.deliveries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Jadwal pengantaran dibuat setelah kesepakatan disetujui kedua pihak.
        </p>
      ) : (
        <ul className="space-y-2">
          {overview.deliveries.map((delivery) => (
            <li
              key={delivery.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
            >
              <span>
                {delivery.viewerIsSender ? "Anda → " : `${delivery.senderName} → `}
                {delivery.receiverName}
                <span className="text-muted-foreground">
                  {" "}
                  · {DELIVERY_METHOD_LABELS[delivery.method]}
                </span>
              </span>
              <span className="font-medium">
                {delivery.method === "buyer_pickup" && delivery.status === "arrived"
                  ? "Siap Diambil"
                  : DELIVERY_STATUS_LABELS[delivery.status]}
              </span>
            </li>
          ))}
        </ul>
      )}

      {tracked?.route ? (
        <DeliveryMapPanel
          route={tracked.route}
          senderName={tracked.senderName}
          receiverName={tracked.receiverName}
          originLabel={tracked.senderArea ?? "Area pengirim"}
          destinationLabel={tracked.receiverArea ?? "Area penerima"}
        />
      ) : null}

      {advice ? <LogisticsAdviceCard advice={advice} /> : null}
    </section>
  );
}
