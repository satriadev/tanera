import { LOCATION_SNAP_GRID_METERS } from "@/lib/config/constants";

/**
 * Privasi lokasi — SPEC.md §9.9.
 *
 * Tanera menyimpan dua representasi lokasi yang terpisah secara fisik:
 *   · titik publik   : sudah di-snap ke grid ±300 m, boleh dibaca semua orang
 *   · titik presisi  : terenkripsi, hanya pemilik dan mitra transaksi
 *                      setelah kesepakatan `locked`
 *
 * `snapToGrid` dipakai di lapisan KUERI dan di trigger database — bukan di
 * komponen. Koordinat presisi tidak boleh pernah masuk ke bundle klien,
 * dan tidak cukup "disamarkan saat ditampilkan": ia tetap terbaca di
 * muatan jaringan.
 */

export type Point = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_000;
const DEG_PER_RAD = 180 / Math.PI;

/**
 * Menggeser titik ke pusat sel grid berukuran `gridMeters`.
 *
 * Ukuran sel pada sumbu bujur menyusut mengikuti lintang, sehingga lebar
 * sel dalam meter tetap kurang-lebih seragam di seluruh wilayah Indonesia.
 */
export function snapToGrid(
  point: Point,
  gridMeters: number = LOCATION_SNAP_GRID_METERS,
): Point {
  const latStep = (gridMeters / EARTH_RADIUS_M) * DEG_PER_RAD;
  const cosLat = Math.cos((point.lat * Math.PI) / 180);

  // Mendekati kutub, cos(lat) menuju nol dan langkah bujur meledak.
  // Tidak relevan untuk Indonesia, tetapi dibatasi agar tidak menghasilkan
  // nilai tak hingga bila ada data yang aneh.
  const safeCosLat = Math.max(Math.abs(cosLat), 0.01);
  const lngStep = latStep / safeCosLat;

  return {
    lat: snapAxis(point.lat, latStep),
    lng: snapAxis(point.lng, lngStep),
  };
}

function snapAxis(value: number, step: number): number {
  return (Math.floor(value / step) + 0.5) * step;
}

/** Jarak lingkaran besar (haversine) dalam meter. */
export function distanceMeters(a: Point, b: Point): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Kunci sel grid — dipakai sebagai kunci cache cuaca bersama, sehingga
 * beberapa pengantaran di area yang sama berbagi satu pengambilan data.
 */
export function gridCellKey(
  point: Point,
  gridMeters: number = LOCATION_SNAP_GRID_METERS,
): string {
  const snapped = snapToGrid(point, gridMeters);
  return `${snapped.lat.toFixed(4)}:${snapped.lng.toFixed(4)}:${gridMeters}`;
}

/**
 * Pembulatan jarak untuk ditampilkan.
 *
 * Titik sudah di-snap, jadi kesalahan jarak bisa mencapai ±300 m.
 * Menampilkan "1,187 km" akan memberi kesan presisi yang tidak ada.
 */
export function formatApproximateDistance(meters: number): string {
  if (meters < 500) return "< 500 m";
  if (meters < 1000) return `± ${Math.round(meters / 100) * 100} m`;

  const km = meters / 1000;
  const rounded = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
  return `± ${rounded.toLocaleString("id-ID")} km`;
}
