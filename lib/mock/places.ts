import "server-only";

import { snapToGrid, type Point } from "@/lib/geo";
import type { Tables } from "@/types/database";

import type { MockDb } from "./db";

/**
 * Titik rumah tiruan untuk `deliveries.origin_point` / `destination_point` —
 * HAPUS bersama `lib/mock/`.
 *
 * Di database, kedua kolom itu adalah titik PRESISI (geografi PostGIS) yang
 * diisi dari alamat kedua pihak saat kesepakatan terkunci. Di sini titiknya
 * dibuat dari pusat area profil ditambah geseran tetap per pengguna, supaya
 * mapper benar-benar punya sesuatu untuk di-snap ke grid.
 *
 * Disimpan sebagai GeoJSON — bentuk yang dikembalikan PostgREST untuk kolom
 * `geography(Point)` bila diminta lewat `ST_AsGeoJSON`.
 */

const AREA_CENTERS: Record<string, Point> = {
  Cicaheum: { lat: -6.902, lng: 107.656 },
  Sukamaju: { lat: -6.9, lng: 107.642 },
  Cibeunying: { lat: -6.895, lng: 107.633 },
  Antapani: { lat: -6.915, lng: 107.66 },
  Arcamanik: { lat: -6.916, lng: 107.682 },
  Ujungberung: { lat: -6.912, lng: 107.702 },
};

const FALLBACK_CENTER: Point = { lat: -6.914, lng: 107.609 };

/** Geseran ±0,003° (≈ 330 m) yang selalu sama untuk pengguna yang sama. */
function offsetFor(id: string): Point {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const a = ((hash & 0xff) / 0xff - 0.5) * 0.006;
  const b = (((hash >> 8) & 0xff) / 0xff - 0.5) * 0.006;
  return { lat: a, lng: b };
}

function homePoint(
  db: MockDb,
  profileId: string,
): { type: "Point"; coordinates: number[] } {
  const area = db.profiles.find((p) => p.id === profileId)?.area_label ?? "";
  const center = AREA_CENTERS[area] ?? FALLBACK_CENTER;
  const offset = offsetFor(profileId);
  return {
    type: "Point",
    coordinates: [center.lng + offset.lng, center.lat + offset.lat],
  };
}

/** Mengisi titik asal & tujuan pengantaran yang masih kosong. */
export function fillDeliveryPoints(db: MockDb, delivery: Tables<"deliveries">): void {
  const tx = db.transactions.find((t) => t.id === delivery.transaction_id);
  if (!tx) return;
  const [senderId, receiverId] =
    delivery.direction === "supplier_to_buyer"
      ? [tx.supplier_id, tx.buyer_id]
      : [tx.buyer_id, tx.supplier_id];
  delivery.origin_point ??= homePoint(db, senderId);
  delivery.destination_point ??= homePoint(db, receiverId);
}

/**
 * Padanan `delivery_point_from_input()` + trigger snap: titik perangkat
 * di-snap SEBELUM disimpan, jadi titik presisi tidak pernah masuk tabel.
 */
export function snappedGeoPoint(point: Point): { type: "Point"; coordinates: number[] } {
  const snapped = snapToGrid(point);
  return { type: "Point", coordinates: [snapped.lng, snapped.lat] };
}

/** Titik di antara asal dan tujuan sebuah pengantaran — untuk data contoh. */
export function pointAlongDelivery(
  db: MockDb,
  delivery: Tables<"deliveries">,
  fraction: number,
): { type: "Point"; coordinates: number[] } | null {
  fillDeliveryPoints(db, delivery);
  const from = delivery.origin_point as { coordinates: number[] } | null;
  const to = delivery.destination_point as { coordinates: number[] } | null;
  const [fromLng, fromLat] = from?.coordinates ?? [];
  const [toLng, toLat] = to?.coordinates ?? [];
  if (
    fromLng === undefined ||
    fromLat === undefined ||
    toLng === undefined ||
    toLat === undefined
  )
    return null;
  return snappedGeoPoint({
    lat: fromLat + (toLat - fromLat) * fraction,
    lng: fromLng + (toLng - fromLng) * fraction,
  });
}
