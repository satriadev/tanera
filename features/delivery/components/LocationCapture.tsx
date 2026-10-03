"use client";

import { MapPin, RotateCw } from "lucide-react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { DELIVERY_LOCATION_WEAK_ACCURACY_M } from "@/lib/config/constants";

import type { LocationErrorKind, LocationState } from "../hooks/useCurrentLocation";

/**
 * Bagian "lokasi Anda" di dialog pengantaran — LOG-10.
 *
 * Status ditulis sebagai teks, bukan hanya warna: belum dibaca, sedang
 * dibaca, siap dikirim, atau gagal (dengan cara memperbaikinya). Kegagalan
 * tidak pernah memblokir tahap pengantaran — kecuali di dialog `Laporkan
 * Lokasi`, yang memang tidak punya isi lain.
 */

const ERROR_TEXT: Record<LocationErrorKind, string> = {
  denied:
    "Izin lokasi ditolak. Izinkan akses lokasi untuk Tanera di pengaturan peramban, lalu coba lagi.",
  unavailable:
    "Lokasi belum dapat dibaca. Pastikan GPS aktif, atau pindah ke tempat terbuka lalu coba lagi.",
  timeout: "Pembacaan lokasi terlalu lama. Coba lagi di tempat dengan sinyal lebih baik.",
  unsupported: "Perangkat atau peramban ini tidak dapat membagikan lokasi.",
};

export function LocationCapture({
  id,
  state,
  onLocate,
  onClear,
  description,
  skipText,
}: {
  id: string;
  state: LocationState;
  onLocate: () => void;
  onClear?: () => void;
  /** Kapan lokasi ini berguna, satu kalimat. */
  description: string;
  /** Akibat bila dilewati; kosongkan bila lokasi wajib. */
  skipText?: string;
}) {
  const weak =
    state.status === "ready" &&
    state.reading.accuracyM > DELIVERY_LOCATION_WEAK_ACCURACY_M;

  return (
    <fieldset className="space-y-3" aria-describedby={`${id}-keterangan`}>
      <legend className="text-sm font-medium">Lokasi Anda</legend>
      <p id={`${id}-keterangan`} className="text-sm text-muted-foreground">
        {description}
        {skipText ? ` ${skipText}` : null}
      </p>

      {state.status === "ready" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
          <p className="flex items-start gap-2 text-sm" role="status">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="font-medium">Lokasi siap dikirim</span>
              <span className="block text-caption text-muted-foreground">
                Akurasi ±{state.reading.accuracyM.toLocaleString("id-ID")} m · disimpan
                sebagai area ±300 m
              </span>
            </span>
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onLocate}>
              <RotateCw aria-hidden="true" />
              Ambil Ulang
            </Button>
            {onClear ? (
              <Button type="button" variant="ghost" size="sm" onClick={onClear}>
                Hapus
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="secondary"
          block
          onClick={onLocate}
          loading={state.status === "locating"}
          disabled={state.status === "locating"}
        >
          <MapPin aria-hidden="true" />
          {state.status === "locating" ? "Membaca lokasi…" : "Bagikan Lokasi Saat Ini"}
        </Button>
      )}

      {weak ? (
        <Alert tone="warning" title="Lokasi kurang tepat">
          Akurasi perangkat sekitar ±
          {state.status === "ready"
            ? state.reading.accuracyM.toLocaleString("id-ID")
            : ""}{" "}
          m. Ambil ulang di tempat terbuka, atau lanjutkan bila memang sudah di lokasi.
        </Alert>
      ) : null}
      {state.status === "error" ? (
        <Alert tone="warning" role="alert">
          {ERROR_TEXT[state.kind]}
        </Alert>
      ) : null}
    </fieldset>
  );
}
