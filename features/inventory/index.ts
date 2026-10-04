/**
 * Kontrak publik fitur inventaris.
 *
 * Seluruh impor oleh rute/halaman atau fitur lain HARUS melalui berkas ini.
 *
 * CATATAN ARSITEKTUR:
 * - Server queries (listMyInventory, getInventoryItem) TIDAK diekspor di sini
 *   karena mengandung `import "server-only"` yang akan mencemari Client
 *   Component. Server Component harus mengimpor langsung dari:
 *   `@/features/inventory/server/queries`
 * - Server Actions ("use server") aman diekspor — Client Component boleh
 *   memanggilnya, termasuk InventoryCard.
 */

export type { InventoryItem, ListingUnit } from "./types";
export { inventoryFormSchema } from "./schema";
export type { InventoryFormInput } from "./schema";
export { INVENTORY_STORAGE_BUCKET } from "./constants";
export { InventoryCard } from "./components/InventoryCard";
export { InventoryList } from "./components/InventoryList";
export { InventoryForm } from "./components/InventoryForm";
export {
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from "./server/actions";
export { canEditInventoryItem, LINKED_ITEM_EDIT_MESSAGE } from "./server/permissions";
