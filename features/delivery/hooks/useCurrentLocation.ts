"use client";

import { useCallback, useState } from "react";

/**
 * Membaca lokasi perangkat SEKALI, atas permintaan pengguna — LOG-10.
 *
 * Bukan `watchPosition`: Tanera tidak melacak pengantar secara terus-menerus.
 * Setiap pembacaan adalah tindakan sadar (menekan tombol), dan hasilnya
 * hanya dikirim bila pengguna menekan simpan.
 */

export type LocationReading = { lat: number; lng: number; accuracyM: number };

export type LocationErrorKind = "unsupported" | "denied" | "unavailable" | "timeout";

export type LocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "ready"; reading: LocationReading; readAt: number }
  | { status: "error"; kind: LocationErrorKind };

function errorKind(error: GeolocationPositionError): LocationErrorKind {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "denied";
    case error.TIMEOUT:
      return "timeout";
    default:
      return "unavailable";
  }
}

export function useCurrentLocation() {
  const [state, setState] = useState<LocationState>({ status: "idle" });

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState({ status: "error", kind: "unsupported" });
      return;
    }
    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setState({
          status: "ready",
          reading: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyM: Math.round(position.coords.accuracy),
          },
          readAt: position.timestamp,
        }),
      (error) => setState({ status: "error", kind: errorKind(error) }),
      // Selalu pembacaan baru: pengantar yang bergerak bisa berpindah ratusan
      // meter dalam 30 detik, dan "Ambil Ulang" harus benar-benar mengulang.
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }, []);

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, locate, reset };
}
