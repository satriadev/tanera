import "server-only";

import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { mapRowToOwnListing } from "./mappers";
import type { OwnListing } from "../types";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * BR-09: `barter_reference_value` tidak dapat dibaca langsung dari tabel —
 * pemilik mengambilnya lewat `own_listing_barter_values()`.
 */
async function ownBarterValues(
  supabase: ServerClient,
  listingIds: string[],
): Promise<Map<string, number | null>> {
  const values = new Map<string, number | null>();
  if (listingIds.length === 0) return values;
  const { data, error } = await supabase.rpc("own_listing_barter_values", {
    p_listing_ids: listingIds,
  });
  if (error) {
    logger.error("listing.ownBarterValues error", { error: error.message });
    throw new AppError("UNKNOWN");
  }
  for (const row of data ?? []) values.set(row.id, row.barter_reference_value);
  return values;
}

/**
 * Daftar listing milik pengguna yang sedang masuk.
 * Kolom disebut eksplisit — tidak ada select("*") (BR-09).
 */
export async function listMyListings(userId: string): Promise<OwnListing[]> {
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

  const rows = data ?? [];
  const barterValues = await ownBarterValues(
    supabase,
    rows.map((row) => row.id),
  );
  return rows.map((row) =>
    mapRowToOwnListing({
      ...row,
      barter_reference_value: barterValues.get(row.id) ?? null,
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
    if (error.code === "PGRST116" || error.code === "22P02") return null; // tidak ditemukan
    logger.error("listing.getOwnListing error", { error: error.message, listingId });
    throw new AppError("UNKNOWN");
  }

  const barterValues = await ownBarterValues(supabase, [data.id]);
  return mapRowToOwnListing({
    ...data,
    barter_reference_value: barterValues.get(data.id) ?? null,
    images: data.listing_images ?? [],
  } as unknown as Parameters<typeof mapRowToOwnListing>[0]);
}
