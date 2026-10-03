import "server-only";

import type { SessionUser } from "@/lib/auth/session";

import type { MockListing } from "./db";
import { dbFor } from "./viewer";

/**
 * Jembatan katalog asli → modul transaksi tiruan — HAPUS bersama `lib/mock/`.
 *
 * Katalog (`features/marketplace`) membaca Supabase, sedangkan transaksi,
 * obrolan, kesepakatan, barter, escrow, dan pengantaran masih memakai data
 * tiruan per pengguna. Supaya tombol `Beli`, `Tanya Supplier`, dan `Ajukan
 * Barter` pada listing asli tetap berjalan, listing dan profil penjualnya
 * disalin ke data tiruan pengguna sebelum modul transaksi dipanggil.
 *
 * BE: hapus berkas ini; `start_purchase()` dan `open_thread()` di Postgres
 * langsung membaca tabel `listings` yang sama dengan katalog.
 */

export type ExternalListing = {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  quantityReserved: number;
  tradeMode: MockListing["trade_mode"];
  pricePerUnit: number | null;
  barterReferenceValue: number | null;
  status: MockListing["status"];
  areaLabel: string | null;
  harvestDate: string | null;
  imagePath: string | null;
  supplier: {
    id: string;
    username: string | null;
    fullName: string;
    avatarUrl: string | null;
    areaLabel: string | null;
    trustScore: number;
    completedTransactions: number;
  };
};

/** Menyalin (atau memperbarui) listing asli ke data tiruan pengguna. */
export function registerExternalListing(
  user: SessionUser,
  listing: ExternalListing,
): void {
  const db = dbFor(user);

  if (!db.categories.some((c) => c.id === listing.categoryId)) {
    db.categories.push({ id: listing.categoryId, name: listing.categoryName });
  }

  if (!db.profiles.some((p) => p.id === listing.supplier.id)) {
    db.profiles.push({
      id: listing.supplier.id,
      username: listing.supplier.username,
      full_name: listing.supplier.fullName,
      avatar_url: listing.supplier.avatarUrl,
      area_label: listing.supplier.areaLabel,
      trust_score: listing.supplier.trustScore,
      completed_transactions: listing.supplier.completedTransactions,
      phone: null,
    });
  }

  const row: MockListing = {
    id: listing.id,
    supplier_id: listing.supplier.id,
    title: listing.title,
    category_id: listing.categoryId,
    unit: listing.unit as MockListing["unit"],
    quantity_available: listing.quantityAvailable,
    quantity_reserved: listing.quantityReserved,
    trade_mode: listing.tradeMode,
    price_per_unit: listing.pricePerUnit,
    barter_reference_value: listing.barterReferenceValue,
    status: listing.status,
    area_label: listing.areaLabel,
    harvest_date: listing.harvestDate,
    image_path: listing.imagePath,
  };

  const index = db.listings.findIndex((l) => l.id === listing.id);
  if (index === -1) {
    db.listings.push(row);
  } else {
    // Stok yang sedang ditahan transaksi tiruan tetap dihormati.
    const current = db.listings[index];
    db.listings[index] = {
      ...row,
      quantity_reserved: Math.max(row.quantity_reserved, current?.quantity_reserved ?? 0),
    };
  }
}
