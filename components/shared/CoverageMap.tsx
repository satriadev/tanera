"use client";

import * as React from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";

import "leaflet/dist/leaflet.css";

/**
 * Satu area pada peta sebaran. Titiknya rata-rata koordinat yang sudah
 * ter-snap grid (SPEC.md §9.9) — area, bukan alamat.
 */
export type CoverageArea = {
  area: string;
  lat: number;
  lng: number;
  listings: number;
};

/** Pusat cadangan bila belum ada area sama sekali: wilayah pilot. */
const FALLBACK_CENTER = { lat: -7.0255, lng: 110.4381 } as const;
const DEFAULT_ZOOM = 12;

/**
 * Peta sebaran area.
 *
 * Memakai `CircleMarker`, bukan penanda ikon, karena dua alasan:
 *
 *  1. Lingkaran menyampaikan "area", bukan "alamat" — dan itu memang yang
 *     ditampilkan Tanera. Penanda berbentuk pin terbaca sebagai titik
 *     presisi, padahal koordinatnya sudah dibulatkan (SPEC.md §9.9).
 *  2. Ikon penanda bawaan Leaflet memuat gambar dari CDN dan rusak di
 *     bundler modern; `CircleMarker` digambar murni dengan SVG.
 *
 * Komponen ini client-only dan dimuat lewat `dynamic(..., { ssr: false })`
 * karena Leaflet menyentuh `window` saat modulnya dievaluasi.
 */

/**
 * Membaca satu token warna dari `:root`.
 *
 * Leaflet menuliskan warna sebagai ATRIBUT SVG (`setAttribute("stroke", …)`),
 * dan atribut presentasi SVG tidak dapat menguraikan `var()`. Jadi nilainya
 * harus berupa warna konkret. Dibaca saat jalan, bukan ditulis ulang di sini,
 * supaya `app/globals.css` tetap satu-satunya tempat warna didefinisikan.
 *
 * `--brand-500`, bukan `--primary`: custom property yang isinya `var(...)`
 * dikembalikan apa adanya oleh `getPropertyValue`, belum terurai.
 */
function readToken(name: string): string {
  if (typeof window === "undefined") return "currentColor";
  const value = getComputedStyle(document.documentElement).getPropertyValue(name);
  return value.trim() || "currentColor";
}

export function CoverageMap({ areas }: { areas: readonly CoverageArea[] }) {
  const center =
    areas.length > 0
      ? {
          lat: areas.reduce((sum, area) => sum + area.lat, 0) / areas.length,
          lng: areas.reduce((sum, area) => sum + area.lng, 0) / areas.length,
        }
      : FALLBACK_CENTER;
  const maxListings = Math.max(...areas.map((area) => area.listings), 1);
  const [brand] = React.useState(() => readToken("--brand-500"));

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={DEFAULT_ZOOM}
      scrollWheelZoom={false}
      className="h-full w-full"
      // Peta bukan konten utama halaman; jangan menarik fokus keyboard
      // sebelum pengguna sampai ke sana.
      aria-label="Peta sebaran area yang sudah terjangkau Tanera"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {areas.map((area) => (
        <CircleMarker
          key={area.area}
          center={[area.lat, area.lng]}
          // Jari-jari mengikuti jumlah listing, dibatasi agar lingkaran
          // terkecil tetap terlihat dan terbesar tidak menutupi tetangganya.
          radius={10 + (area.listings / maxListings) * 14}
          pathOptions={{
            color: brand,
            fillColor: brand,
            fillOpacity: 0.22,
            weight: 2,
          }}
        >
          <Tooltip direction="top" offset={[0, -8]}>
            {area.area}
          </Tooltip>
          <Popup>
            <span className="font-semibold">{area.area}</span>
            <br />
            {area.listings} panen tersedia
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
