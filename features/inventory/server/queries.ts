import "server-only";

import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { SIGNED_IMAGE_URL_TTL_SECONDS } from "@/lib/config/constants";
import { mapRowToInventoryItem } from "./mappers";
import { INVENTORY_STORAGE_BUCKET } from "../constants";
import { getMockInventoryItems, getMockInventoryItem } from "./mock";
import type { InventoryItem } from "../types";

const USE_MOCK = !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("supabase.co");

/**
 * Bucket `inventory-images` privat (SPEC.md §8.4): tidak ada URL publiknya.
 * Karena itu foto hanya bisa ditampilkan lewat URL bertanda tangan yang dibuat
 * di server. Kegagalan membuat URL tidak boleh menggagalkan seluruh halaman —
 * foto ditandai `imageUrl: null` dan kartu menampilkan tempat kosong.
 */
async function withSignedImageUrls(
  supabase: Awaited<ReturnType<typeof createClient>>,
  items: InventoryItem[],
): Promise<InventoryItem[]> {
  return Promise.all(
    items.map(async (item) => {
      if (!item.imagePath) return item;

      const { data, error } = await supabase.storage
        .from(INVENTORY_STORAGE_BUCKET)
        .createSignedUrl(item.imagePath, SIGNED_IMAGE_URL_TTL_SECONDS);

      if (error || !data) {
        logger.warn("inventory: URL foto bertanda tangan gagal dibuat", {
          error: error?.message,
          itemId: item.id,
        });
        return { ...item, imageUrl: null };
      }

      return { ...item, imageUrl: data.signedUrl };
    }),
  );
}

/**
 * Daftar semua item inventaris milik pengguna.
 * Dipakai oleh fitur barter (Juli) lewat features/inventory/index.ts.
 */
export async function listMyInventory(userId: string): Promise<InventoryItem[]> {
  if (USE_MOCK) {
    logger.info("inventory.listMyInventory: menggunakan mock");
    return getMockInventoryItems();
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_items")
    .select(
      `
      id,
      name,
      category_id,
      unit,
      quantity,
      reference_value_per_unit,
      image_path,
      note,
      linked_listing_id,
      owner_id,
      created_at,
      updated_at,
      categories ( name )
    `,
    )
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    logger.error("inventory.listMyInventory error", { error: error.message });
    throw new AppError("UNKNOWN");
  }

  return withSignedImageUrls(
    supabase,
    (data ?? []).map((row) =>
      mapRowToInventoryItem({
        ...row,
        category_name:
          (Array.isArray(row.categories)
            ? row.categories[0]?.name
            : (row.categories as unknown as { name: string } | null)?.name) ?? "",
      } as unknown as Parameters<typeof mapRowToInventoryItem>[0]),
    ),
  );
}

/** Satu item inventaris milik sendiri. */
export async function getInventoryItem(
  userId: string,
  itemId: string,
): Promise<InventoryItem | null> {
  if (USE_MOCK) {
    logger.info("inventory.getInventoryItem: menggunakan mock", { itemId });
    return getMockInventoryItem(itemId);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_items")
    .select(
      `
      id,
      name,
      category_id,
      unit,
      quantity,
      reference_value_per_unit,
      image_path,
      note,
      linked_listing_id,
      owner_id,
      created_at,
      updated_at,
      categories ( name )
    `,
    )
    .eq("id", itemId)
    .eq("owner_id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    logger.error("inventory.getInventoryItem error", { error: error.message, itemId });
    throw new AppError("UNKNOWN");
  }

  const [item] = await withSignedImageUrls(supabase, [
    mapRowToInventoryItem({
      ...data,
      category_name:
        (Array.isArray(data.categories)
          ? data.categories[0]?.name
          : (data.categories as unknown as { name: string } | null)?.name) ?? "",
    } as unknown as Parameters<typeof mapRowToInventoryItem>[0]),
  ]);

  return item;
}
