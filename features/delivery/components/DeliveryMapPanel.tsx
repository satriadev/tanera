"use client";

import dynamic from "next/dynamic";

import { Distance } from "@/components/shared/Quantity";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

import { CURRENT_POSITION_LABEL } from "../constants";
import type { DeliveryRouteView } from "../types";

/**
 * Peta pengantaran + legenda dan keterangan posisinya.
 *
 * Berkas ini ada karena `dynamic(..., { ssr: false })` hanya boleh dipanggil
 * dari Client Component, dan Leaflet menyentuh `window` saat dievaluasi.
 * Legenda ditulis sebagai teks, bukan hanya warna di peta: status ditandai
 * warna DAN teks.
 */
const DeliveryMap = dynamic(() => import("./DeliveryMap").then((m) => m.DeliveryMap), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

/** Satu kalimat "barang sedang di mana", jujur tentang dari mana asalnya. */
function PositionText({
  route,
  senderName,
  receiverName,
}: {
  route: DeliveryRouteView;
  senderName: string;
  receiverName: string;
}) {
  const receiverPlace =
    receiverName === "Anda" ? "tempat Anda" : `tempat ${receiverName}`;
  const reportedBy = senderName === "Anda" ? "Anda" : senderName;

  if (route.source === "reported" && route.reportedAt) {
    return (
      <>
        {route.position === "destination"
          ? `${reportedBy} menandai tiba dan membagikan lokasi`
          : route.position === "origin"
            ? `${reportedBy} membagikan lokasi saat menyiapkan barang`
            : `Lokasi terakhir dilaporkan ${reportedBy}`}{" "}
        (<RelativeTime value={route.reportedAt} variant="smart" className="text-sm" />)
        {route.accuracyM !== null
          ? `, akurasi ±${route.accuracyM.toLocaleString("id-ID")} m.`
          : "."}
      </>
    );
  }
  switch (route.position) {
    case "origin":
      return <>Barang masih di tempat {senderName}.</>;
    case "en_route":
      return (
        <>
          Barang sedang dalam perjalanan. {reportedBy} belum membagikan lokasi, jadi
          posisi diperkirakan dari jadwal berangkat dan perkiraan tiba.
        </>
      );
    case "destination":
      return <>Barang sudah sampai di {receiverPlace}.</>;
  }
}

export function DeliveryMapPanel({
  route,
  senderName,
  receiverName,
  originLabel,
  destinationLabel,
  className,
}: {
  route: DeliveryRouteView;
  senderName: string;
  receiverName: string;
  originLabel: string;
  destinationLabel: string;
  className?: string;
}) {
  return (
    <figure className={cn("space-y-2", className)}>
      <div className="h-64 overflow-hidden rounded-lg border border-border sm:h-72">
        <DeliveryMap
          route={route}
          originLabel={originLabel}
          destinationLabel={destinationLabel}
        />
      </div>
      <figcaption className="space-y-1.5">
        <p className="text-sm">
          <PositionText
            route={route}
            senderName={senderName}
            receiverName={receiverName}
          />
        </p>
        {route.arrivalOffsetM !== null ? (
          <Alert tone="warning" className="p-3 text-sm">
            Lokasi saat menandai tiba berjarak <Distance meters={route.arrivalOffsetM} />{" "}
            dari area tujuan. Pastikan barang benar-benar sudah diterima sebelum
            mengonfirmasi.
          </Alert>
        ) : null}
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
          <li className="inline-flex items-center gap-1.5">
            <span
              className="size-3 rounded-full border-2 border-muted-foreground bg-surface-muted"
              aria-hidden="true"
            />
            Asal · {originLabel}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span
              className="size-3 rounded-full border-2 border-primary bg-surface-brand"
              aria-hidden="true"
            />
            Tujuan · {destinationLabel}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-primary" aria-hidden="true" />
            {CURRENT_POSITION_LABEL[route.source]}
          </li>
          {route.trail.length > 1 ? (
            <li className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full border-2 border-primary bg-surface"
                aria-hidden="true"
              />
              Lokasi yang pernah dilaporkan
            </li>
          ) : null}
          <li>Lokasi ditampilkan sebagai area ±300 m.</li>
        </ul>
      </figcaption>
    </figure>
  );
}
