import type { Database } from "@/types/database";
import type { InventoryItem } from "../types";

type InventoryRow = Database["public"]["Tables"]["inventory_items"]["Row"];

/**
 * Baris inventory_items + nama kategori → InventoryItem
 */
export function mapRowToInventoryItem(
  row: InventoryRow & { category_name: string; image_url?: string | null },
): InventoryItem {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    unit: row.unit,
    quantity: Number(row.quantity),
    referenceValuePerUnit: Number(row.reference_value_per_unit),
    imagePath: row.image_path,
    imageUrl: row.image_url ?? null,
    note: row.note,
    linkedListingId: row.linked_listing_id,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
