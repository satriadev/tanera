/**
 * Data mock untuk fitur inventaris.
 *
 * Dipakai HANYA saat database belum siap.
 */

import type { InventoryItem } from "../types";

export const mockInventoryItems: InventoryItem[] = [
  {
    id: "inv-mock-1",
    name: "Cabai Merah Segar Panen Hari Ini",
    categoryId: "cat-cabai",
    categoryName: "Cabai",
    unit: "kg",
    quantity: 15,
    referenceValuePerUnit: 48000,
    imagePath: null,
    imageUrl: null,
    note: "Dari listing barter",
    linkedListingId: "listing-mock-1",
    ownerId: "mock-user-id",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "inv-mock-2",
    name: "Pupuk Organik Cair",
    categoryId: "cat-pupuk",
    categoryName: "Pupuk & Media Tanam",
    unit: "liter",
    quantity: 5,
    referenceValuePerUnit: 20000,
    imagePath: null,
    imageUrl: null,
    note: null,
    linkedListingId: null,
    ownerId: "mock-user-id",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function getMockInventoryItems(): InventoryItem[] {
  return mockInventoryItems;
}

export function getMockInventoryItem(id: string): InventoryItem | null {
  return mockInventoryItems.find((i) => i.id === id) ?? null;
}
