"use server";

import { revalidatePath } from "next/cache";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { err, ok } from "@/lib/result";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/result";
import { inventoryFormSchema } from "../schema";
import { getInventoryItem } from "./queries";
import { canEditInventoryItem, LINKED_ITEM_EDIT_MESSAGE } from "./permissions";

/**
 * Tambah item inventaris baru.
 * Lima tahap wajib Server Action.
 */
export async function createInventoryItem(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2. Validasi Zod
  const parsed = inventoryFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return err("VALIDATION_FAILED", fieldErrors);
  }

  const data = parsed.data;

  // 3. Validasi imagePath (bila ada)
  if (data.imagePath && !data.imagePath.startsWith(`${user.id}/`)) {
    logger.error("createInventoryItem: imagePath tidak diawali user_id", {
      userId: user.id,
    });
    return err("VALIDATION_FAILED");
  }

  const supabase = await createClient();

  // 4. Mutasi
  const { data: item, error: insertError } = await supabase
    .from("inventory_items")
    .insert({
      owner_id: user.id,
      name: data.name,
      category_id: data.categoryId,
      unit: data.unit,
      quantity: data.quantity,
      reference_value_per_unit: data.referenceValuePerUnit,
      image_path: data.imagePath ?? null,
      note: data.note ?? null,
    })
    .select("id")
    .single();

  if (insertError || !item) {
    logger.error("createInventoryItem: insert error", { error: insertError?.message });
    return err("UNKNOWN");
  }

  // 5. Revalidasi
  revalidatePath("/panen/inventaris");

  return ok({ id: item.id });
}

/**
 * Perbarui item inventaris.
 * Item yang terhubung listing tidak dapat diubah langsung.
 */
export async function updateInventoryItem(
  itemId: string,
  input: unknown,
): Promise<ActionResult<void>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2. Validasi Zod
  const parsed = inventoryFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return err("VALIDATION_FAILED", fieldErrors);
  }

  const data = parsed.data;

  // 3. Cek kepemilikan dan otorisasi
  const existing = await getInventoryItem(user.id, itemId);
  if (!existing) return err("NOT_FOUND");
  if (!canEditInventoryItem(user, existing)) {
    return err("FORBIDDEN", { _: [LINKED_ITEM_EDIT_MESSAGE] });
  }

  // Validasi imagePath
  if (data.imagePath && !data.imagePath.startsWith(`${user.id}/`)) {
    return err("VALIDATION_FAILED");
  }

  const supabase = await createClient();

  // 4. Mutasi
  const { error: updateError } = await supabase
    .from("inventory_items")
    .update({
      name: data.name,
      category_id: data.categoryId,
      unit: data.unit,
      quantity: data.quantity,
      reference_value_per_unit: data.referenceValuePerUnit,
      image_path: data.imagePath ?? null,
      note: data.note ?? null,
    })
    .eq("id", itemId)
    .eq("owner_id", user.id);

  if (updateError) {
    logger.error("updateInventoryItem: update error", {
      error: updateError.message,
      itemId,
    });
    return err("UNKNOWN");
  }

  // 5. Revalidasi
  revalidatePath("/panen/inventaris");

  return ok();
}

/**
 * Hapus item inventaris.
 * Item yang terhubung listing tidak dapat dihapus langsung.
 */
export async function deleteInventoryItem(itemId: string): Promise<ActionResult<void>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2-3. Cek kepemilikan
  const existing = await getInventoryItem(user.id, itemId);
  if (!existing) return err("NOT_FOUND");
  if (!canEditInventoryItem(user, existing)) {
    return err("FORBIDDEN", { _: [LINKED_ITEM_EDIT_MESSAGE] });
  }

  const supabase = await createClient();

  // 4. Mutasi
  const { error: deleteError } = await supabase
    .from("inventory_items")
    .delete()
    .eq("id", itemId)
    .eq("owner_id", user.id);

  if (deleteError) {
    logger.error("deleteInventoryItem: delete error", {
      error: deleteError.message,
      itemId,
    });
    return err("UNKNOWN");
  }

  // 5. Revalidasi
  revalidatePath("/panen/inventaris");

  return ok();
}
