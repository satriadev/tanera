import { CalendarClock, Clock, Lock, MapPin, Package, Truck } from "lucide-react";

import { Distance, Quantity } from "@/components/shared/Quantity";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { StatusSteps } from "@/components/shared/StatusSteps";
import { Skeleton } from "@/components/ui/Skeleton";
import { DELIVERY_METHOD_LABELS, DELIVERY_STATUS_LABELS } from "@/lib/copy";
import { formatDateTime, formatSmartTimestamp } from "@/lib/date";
import { DELIVERY_STATUSES } from "@/types/domain";

import type { DeliveryView } from "../types";
import { AdvanceDeliveryButton } from "./AdvanceDeliveryButton";
import { ConfirmReceiptDialog } from "./ConfirmReceiptDialog";
import { DeliveryMapPanel } from "./DeliveryMapPanel";
import { LogisticsAdviceCard } from "./LogisticsAdviceCard";
import { ReportLocationButton } from "./ReportLocationButton";
import { WeatherPanel } from "./WeatherPanel";

/**
 * Satu arah pengantaran — jual-beli punya satu, barter punya dua (§9.1).
 *
 * Urutan isi: siapa → siapa · tracking bar · peta · jadwal & jarak · barang ·
 * aksi sesuai peran · Saran Logistik AI · cuaca · jejak tahap.
 */
export function DeliveryCard({
  delivery,
  transactionId,
  isBarter,
  usesEscrow,
  reviewHref,
  advanceVariant,
}: {
  delivery: DeliveryView;
  transactionId: string;
  isBarter: boolean;
  usesEscrow: boolean;
  reviewHref: string | null;
  advanceVariant: "primary" | "secondary";
}) {
  const pickup = delivery.method === "buyer_pickup";
  // LOG-09: ambil sendiri melewati `Dalam Perjalanan`.
  const statuses = DELIVERY_STATUSES.filter(
    (status) => !(pickup && status === "in_transit"),
  );
  const reachedAt = (status: string) =>
    delivery.events.filter((e) => e.status === status).at(-1)?.createdAt ?? null;

  const title = delivery.viewerIsSender
    ? `Kiriman Anda untuk ${delivery.receiverName}`
    : `Kiriman ${delivery.senderName} untuk Anda`;

  return (
    <section
      aria-label={title}
      className="space-y-5 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <header className="space-y-1">
        <p className="text-label uppercase text-muted-foreground">
          {delivery.viewerIsSender ? "Anda pengirim" : "Anda penerima"}
        </p>
        <h2 className="text-h3">{title}</h2>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            {pickup ? (
              <MapPin className="size-4" aria-hidden="true" />
            ) : (
              <Truck className="size-4" aria-hidden="true" />
            )}
            {DELIVERY_METHOD_LABELS[delivery.method]}
          </span>
          {delivery.senderArea && delivery.receiverArea ? (
            <span>
              {delivery.senderArea} → {delivery.receiverArea}
            </span>
          ) : null}
          {delivery.distanceM !== null ? <Distance meters={delivery.distanceM} /> : null}
        </p>
      </header>

      <StatusSteps
        steps={statuses.map((status) => ({
          key: status,
          label:
            pickup && status === "arrived"
              ? "Siap Diambil"
              : DELIVERY_STATUS_LABELS[status],
          reachedAt: status === "awaiting_confirmation" ? null : reachedAt(status),
        }))}
        currentIndex={
          delivery.status === "received"
            ? statuses.length
            : Math.max(0, statuses.indexOf(delivery.status))
        }
      />

      {delivery.route ? (
        <DeliveryMapPanel
          route={delivery.route}
          senderName={delivery.senderName}
          receiverName={delivery.receiverName}
          originLabel={delivery.senderArea ?? "Area pengirim"}
          destinationLabel={delivery.receiverArea ?? "Area penerima"}
        />
      ) : null}

      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="flex items-start gap-2">
          <CalendarClock
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div>
            <dt className="text-muted-foreground">Jadwal</dt>
            <dd>
              {delivery.scheduledAt
                ? formatDateTime(delivery.scheduledAt)
                : "Belum dijadwalkan"}
            </dd>
          </div>
        </div>
        {delivery.status === "in_transit" && delivery.etaAt ? (
          <div className="flex items-start gap-2">
            <Clock
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div>
              <dt className="text-muted-foreground">Perkiraan tiba</dt>
              <dd>{formatSmartTimestamp(delivery.etaAt)}</dd>
            </div>
          </div>
        ) : null}
        <div className="flex items-start gap-2">
          <Package
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div>
            <dt className="text-muted-foreground">Barang</dt>
            <dd>
              {delivery.items.length === 0
                ? "Sesuai kesepakatan"
                : delivery.items.map((item, index) => (
                    <span key={item.name}>
                      {index > 0 ? ", " : null}
                      {item.name}{" "}
                      <Quantity
                        value={item.quantity}
                        unit={item.unit}
                        className="font-normal"
                      />
                    </span>
                  ))}
            </dd>
          </div>
        </div>
      </dl>

      {/* Aksi sesuai peran */}
      {delivery.blockedByPayment ? (
        <p className="flex items-start gap-2 rounded-md bg-surface-muted p-3 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Pengantaran dapat dimulai setelah pembayaran diterima dan ditahan Tanera.
        </p>
      ) : null}
      {delivery.nextStep ? (
        <div className="space-y-2">
          <AdvanceDeliveryButton
            deliveryId={delivery.id}
            step={delivery.nextStep}
            method={delivery.method}
            receiverName={delivery.receiverName}
            variant={advanceVariant}
          />
          <p className="text-caption text-muted-foreground">{delivery.nextStep.hint}</p>
        </div>
      ) : null}
      {delivery.canReportLocation ? (
        <div className="space-y-2">
          <ReportLocationButton
            deliveryId={delivery.id}
            receiverName={delivery.receiverName}
          />
          <p className="text-caption text-muted-foreground">
            Opsional. Tidak mengubah tahap; {delivery.receiverName} melihatnya di peta.
          </p>
        </div>
      ) : null}
      {delivery.canConfirm ? (
        <ConfirmReceiptDialog
          transactionId={transactionId}
          senderName={delivery.senderName}
          usesEscrow={usesEscrow}
          isBarter={isBarter}
          reviewHref={reviewHref}
        />
      ) : null}
      {delivery.status === "arrived" && delivery.viewerIsSender ? (
        <p className="text-sm text-muted-foreground">
          Menunggu {delivery.receiverName} memeriksa dan mengonfirmasi penerimaan.
        </p>
      ) : null}
      {delivery.status === "received" && delivery.receivedAt ? (
        <p className="text-sm text-success">
          Diterima {formatDateTime(delivery.receivedAt)}.
        </p>
      ) : null}

      {/* Saran Logistik AI — LOG-05 */}
      {delivery.advice ? (
        <LogisticsAdviceCard advice={delivery.advice} />
      ) : delivery.advicePending ? (
        <div
          className="space-y-2 rounded-lg border border-info/20 bg-info-soft p-4"
          aria-busy="true"
        >
          <p className="text-sm text-muted-foreground">
            Saran logistik sedang disiapkan…
          </p>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : null}

      {/* Cuaca lintas wilayah — LOG-04 */}
      <div className="space-y-2">
        <h3 className="text-body-strong">Cuaca di jalur pengantaran</h3>
        <WeatherPanel
          weather={delivery.weather}
          stageReached={delivery.status !== "awaiting_confirmation"}
        />
      </div>

      {/* Jejak tahap — LOG-03 */}
      <div className="space-y-2">
        <h3 className="text-body-strong">Jejak pengantaran</h3>
        {delivery.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada perubahan tahap.</p>
        ) : (
          <ol className="space-y-3 border-l border-border pl-4">
            {[...delivery.events].reverse().map((event) => (
              <li key={event.id} className="relative space-y-0.5">
                <span
                  className="absolute -left-5 top-1.5 size-2 rounded-full bg-border-strong"
                  aria-hidden="true"
                />
                <p className="text-sm">
                  <span className="font-medium">
                    {event.kind === "location"
                      ? "Lokasi dilaporkan"
                      : pickup && event.status === "arrived"
                        ? "Siap Diambil"
                        : DELIVERY_STATUS_LABELS[event.status]}
                  </span>
                  <span className="text-muted-foreground"> · {event.actorName}</span>
                </p>
                {event.note ? (
                  <p className="text-sm text-muted-foreground">{event.note}</p>
                ) : null}
                {event.hasLocation ? (
                  <p className="flex items-center gap-1 text-caption text-muted-foreground">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    Lokasi tercatat
                    {event.accuracyM !== null
                      ? ` · akurasi ±${event.accuracyM.toLocaleString("id-ID")} m`
                      : null}
                  </p>
                ) : null}
                <RelativeTime value={event.createdAt} variant="smart" />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
