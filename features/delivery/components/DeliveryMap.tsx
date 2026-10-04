"use client";

import * as React from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
} from "react-leaflet";

import { LOCATION_SNAP_GRID_METERS } from "@/lib/config/constants";

import { CURRENT_POSITION_LABEL } from "../constants";
import type { DeliveryRouteView } from "../types";

import "leaflet/dist/leaflet.css";

/**
 * Peta satu arah pengantaran: area asal, area tujuan, dan posisi barang.
 *
 * Asal dan tujuan digambar sebagai LINGKARAN seluas sel grid, bukan pin —
 * titiknya sudah dibulatkan ±300 m dan peta tidak boleh memberi kesan alamat
 * presisi (sama dengan `CoverageMap`). Garis lurus antara keduanya hanya
 * penanda arah, bukan rute jalan. Garis tebal melewati titik-titik yang
 * dilaporkan pengantar (LOG-10), lalu berakhir di posisi sekarang.
 *
 * Client-only; dimuat lewat `DeliveryMapPanel` dengan `ssr: false`.
 */

/** Lihat `CoverageMap`: atribut SVG Leaflet tidak dapat menguraikan `var()`. */
function readToken(name: string): string {
  if (typeof window === "undefined") return "currentColor";
  const value = getComputedStyle(document.documentElement).getPropertyValue(name);
  return value.trim() || "currentColor";
}

export function DeliveryMap({
  route,
  originLabel,
  destinationLabel,
}: {
  route: DeliveryRouteView;
  originLabel: string;
  destinationLabel: string;
}) {
  const [colors] = React.useState(() => ({
    brand: readToken("--brand-500"),
    stone: readToken("--stone-500"),
    surface: readToken("--surface") || "#ffffff",
  }));

  const origin: [number, number] = [route.origin.lat, route.origin.lng];
  const destination: [number, number] = [route.destination.lat, route.destination.lng];
  const current: [number, number] = [route.current.lat, route.current.lng];
  // Titik yang dilaporkan sebelum posisi sekarang — jejak, bukan posisi.
  const trail = route.trail
    .filter((p) => p.lat !== route.current.lat || p.lng !== route.current.lng)
    .map((p): [number, number] => [p.lat, p.lng]);

  return (
    <MapContainer
      bounds={[origin, destination]}
      boundsOptions={{ padding: [56, 56], maxZoom: 15 }}
      scrollWheelZoom={false}
      className="z-0 h-full w-full"
      aria-label={`Peta pengantaran dari ${originLabel} ke ${destinationLabel}`}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Arah keseluruhan, lalu bagian yang sudah dilalui. */}
      <Polyline
        positions={[origin, destination]}
        pathOptions={{ color: colors.stone, weight: 2, dashArray: "6 6" }}
      />
      {route.position !== "origin" ? (
        <Polyline
          positions={[origin, ...trail, current]}
          pathOptions={{ color: colors.brand, weight: 3 }}
        />
      ) : null}

      <Circle
        center={origin}
        radius={LOCATION_SNAP_GRID_METERS}
        pathOptions={{
          color: colors.stone,
          fillColor: colors.stone,
          fillOpacity: 0.12,
          weight: 2,
        }}
      >
        <Tooltip direction="top">Asal · {originLabel}</Tooltip>
      </Circle>
      <Circle
        center={destination}
        radius={LOCATION_SNAP_GRID_METERS}
        pathOptions={{
          color: colors.brand,
          fillColor: colors.brand,
          fillOpacity: 0.12,
          weight: 2,
        }}
      >
        <Tooltip direction="top">Tujuan · {destinationLabel}</Tooltip>
      </Circle>

      {trail.map((point) => (
        <CircleMarker
          key={point.join(",")}
          center={point}
          radius={4}
          pathOptions={{
            color: colors.brand,
            fillColor: colors.surface,
            fillOpacity: 1,
            weight: 2,
          }}
        >
          <Tooltip direction="top">Lokasi yang pernah dilaporkan</Tooltip>
        </CircleMarker>
      ))}

      <CircleMarker
        center={current}
        radius={8}
        pathOptions={{
          color: colors.surface,
          fillColor: colors.brand,
          fillOpacity: 1,
          weight: 3,
        }}
      >
        <Tooltip direction="top" offset={[0, -8]}>
          {CURRENT_POSITION_LABEL[route.source]}
        </Tooltip>
      </CircleMarker>
    </MapContainer>
  );
}
