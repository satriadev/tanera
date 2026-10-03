import "server-only";

import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { mapRowToOwnListing } from "./mappers";
import { getMockOwnListings, getMockOwnListing } from "./mock";
import type { OwnListing } from "../types";

const USE_MOCK = !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("supabase.co");

/**
 * Daftar listing milik pengguna yang sedang masuk.
 * Kolom disebut eksplisit — tidak ada select("*") (BR-09).
 */
export async function listMyListings(userId: string): Promise<OwnListing[]> {
  if (USE_MOCK) {
    logger.info("listing.listMyListings: menggunakan mock");
    return getMockOwnListings();
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id,
      title,
      description,
      category_id,
      unit,
      quantity_available,
      quantity_reserved,
      trade_mode,
      price_per_unit,
      barter_reference_value,
      harvest_date,
      status,
      created_at,
      updated_at,
      listing_images (
        id,
        storage_path,
        sort_order
      )
    `,
    )
    .eq("supplier_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    logger.error("listing.listMyListings error", { error: error.message });
    throw new AppError("UNKNOWN");
  }

  return (data ?? []).map((row) =>
    mapRowToOwnListing({
      ...row,
      images: row.listing_images ?? [],
    } as unknown as Parameters<typeof mapRowToOwnListing>[0]),
  );
}

/**
 * Satu listing milik sendiri — untuk form ubah.
 * Mengembalikan null bila tidak ditemukan (bukan milik pengguna ini atau tidak ada).
 */
export async function getOwnListing(
  userId: string,
  listingId: string,
): Promise<OwnListing | null> {
  if (USE_MOCK) {
    logger.info("listing.getOwnListing: menggunakan mock", { listingId });
    return getMockOwnListing(listingId);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id,
      title,
      description,
      category_id,
      unit,
      quantity_available,
      quantity_reserved,
      trade_mode,
      price_per_unit,
      barter_reference_value,
      harvest_date,
      status,
      created_at,
      updated_at,
      listing_images (
        id,
        storage_path,
        sort_order
      )
    `,
    )
    .eq("id", listingId)
    .eq("supplier_id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // tidak ditemukan
    logger.error("listing.getOwnListing error", { error: error.message, listingId });
    throw new AppError("UNKNOWN");
  }

  return mapRowToOwnListing({
    ...data,
    images: data.listing_images ?? [],
  } as unknown as Parameters<typeof mapRowToOwnListing>[0]);
}
