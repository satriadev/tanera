"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { PriceRange } from "@/components/shared/PriceEstimate";
import { redirect } from "next/navigation";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { err, ok } from "@/lib/result";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/result";
import { listingFormSchema } from "../schema";
import { canEditListing, canChangeQuantity } from "./permissions";
import { getOwnListing } from "./queries";
import type { ListingStatus } from "../types";

type SettableStatus = "paused" | "active" | "archived";

/**
 * Jeda, lanjutkan, atau arsipkan listing.
 *
 * Lima tahap sesuai SPEC.md §5 — urutan wajib Server Action:
 *   1. autentikasi
 *   2. validasi input
 *   3. otorisasi (kepemilikan)
 *   4. mutasi
 *   5. revalidatePath
 *
 * Jangan menulis sold_out — itu dikelola trigger DB.
 */
export async function setListingStatus(
  listingId: string,
  newStatus: SettableStatus,
): Promise<ActionResult<void>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2. Validasi input
  if (!listingId || !["paused", "active", "archived"].includes(newStatus)) {
    return err("VALIDATION_FAILED");
  }

  const supabase = await createClient();

  // 3. Otorisasi — cek kepemilikan
  const { data: existing, error: fetchError } = await supabase
    .from("listings")
    .select("id, supplier_id, status")
    .eq("id", listingId)
    .eq("supplier_id", user.id)
    .single();

  if (fetchError || !existing) {
    return err("NOT_FOUND");
  }

  // Tidak boleh mengubah status yang sudah diarsipkan
  if (existing.status === "archived") {
    return err("FORBIDDEN");
  }

  // Tidak boleh mengubah sold_out (dikelola trigger)
  if (existing.status === "sold_out" && newStatus === "paused") {
    return err("VALIDATION_FAILED");
  }

  // 4. Mutasi
  const { error: updateError } = await supabase
    .from("listings")
    .update({ status: newStatus as ListingStatus })
    .eq("id", listingId)
    .eq("supplier_id", user.id);

  if (updateError) {
    logger.error("setListingStatus error", {
      error: updateError.message,
      listingId,
      newStatus,
    });
    return err("LISTING_UPDATE_FAILED");
  }

  // 5. Revalidasi
  revalidatePath("/panen");
  revalidatePath("/jelajah");
  revalidatePath(`/jelajah/${listingId}`);

  return ok();
}

/**
 * Buat listing baru.
 *
 * Urutan wajib Server Action:
 *   1. autentikasi (email terverifikasi)
 *   2. validasi Zod
 *   3. otorisasi domain
 *   4. pastikan setiap imagePath diawali <user_id>/
 *   5. mutasi listings + listing_images
 *   6. sinkron inventaris barter lewat `sync_listing_inventory` (atomik)
 *   7. revalidatePath
 */
export async function createListing(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2. Validasi Zod
  const parsed = listingFormSchema.safeParse(input);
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

  // 3. Validasi imagePaths — setiap path harus diawali user_id/
  const invalidPaths = data.imagePaths.filter((p) => !p.startsWith(`${user.id}/`));
  if (invalidPaths.length > 0) {
    logger.error("createListing: imagePath tidak diawali user_id", {
      userId: user.id,
      invalidPaths,
    });
    return err("VALIDATION_FAILED");
  }

  const supabase = await createClient();

  // 4. Mutasi listings
  const { data: listing, error: insertError } = await supabase
    .from("listings")
    .insert({
      supplier_id: user.id,
      title: data.title,
      description: data.description ?? null,
      category_id: data.categoryId,
      unit: data.unit,
      quantity_available: data.quantityAvailable,
      trade_mode: data.tradeMode,
      price_per_unit: data.pricePerUnit ?? null,
      barter_reference_value: data.barterReferenceValue ?? null,
      harvest_date: data.harvestDate ?? null,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !listing) {
    logger.error("createListing: insert error", {
      error: insertError?.message,
      userId: user.id,
    });
    return err("LISTING_CREATE_FAILED");
  }

  // 5. Insert listing_images
  if (data.imagePaths.length > 0) {
    const { error: imagesError } = await supabase.from("listing_images").insert(
      data.imagePaths.map((path, index) => ({
        listing_id: listing.id,
        storage_path: path,
        sort_order: index,
      })),
    );
    if (imagesError) {
      logger.error("createListing: gambar gagal disimpan", {
        error: imagesError.message,
        listingId: listing.id,
      });
      // Listing sudah ada, beri peringatan tapi tidak gagal total
    }
  }

  // 6. Sinkron inventaris barter (atomik di database)
  await syncListingInventory(supabase, listing.id);

  // 7. Revalidasi
  revalidatePath("/panen");
  revalidatePath("/jelajah");

  return ok({ id: listing.id });
}

/**
 * Perbarui listing yang ada.
 */
export async function updateListing(
  listingId: string,
  input: unknown,
): Promise<ActionResult<void>> {
  // 1. Autentikasi
  const user = await requireOnboardedUser();

  // 2. Validasi Zod
  const parsed = listingFormSchema.safeParse(input);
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

  // 3. Cek kepemilikan dan otorisasi domain
  const existing = await getOwnListing(user.id, listingId);
  if (!existing) return err("NOT_FOUND");
  if (!canEditListing(user, existing)) return err("FORBIDDEN");

  // Cek kuantitas tidak di bawah reserved
  if (!canChangeQuantity(existing, data.quantityAvailable)) {
    return err("VALIDATION_FAILED", {
      quantityAvailable: [
        `Kuantitas tidak boleh di bawah ${existing.quantityReserved} (sudah terikat kesepakatan aktif).`,
      ],
    });
  }

  // 4. Validasi imagePaths
  const invalidPaths = data.imagePaths.filter((p) => !p.startsWith(`${user.id}/`));
  if (invalidPaths.length > 0) {
    logger.error("updateListing: imagePath tidak diawali user_id", {
      userId: user.id,
      invalidPaths,
    });
    return err("VALIDATION_FAILED");
  }

  const supabase = await createClient();

  // 5. Update listings
  const { error: updateError } = await supabase
    .from("listings")
    .update({
      title: data.title,
      description: data.description ?? null,
      category_id: data.categoryId,
      unit: data.unit,
      quantity_available: data.quantityAvailable,
      trade_mode: data.tradeMode,
      price_per_unit: data.pricePerUnit ?? null,
      barter_reference_value: data.barterReferenceValue ?? null,
      harvest_date: data.harvestDate ?? null,
    })
    .eq("id", listingId)
    .eq("supplier_id", user.id);

  if (updateError) {
    logger.error("updateListing: update error", {
      error: updateError.message,
      listingId,
    });
    return err("LISTING_UPDATE_FAILED");
  }

  // 6. Update listing_images — hapus lama, insert baru
  await supabase.from("listing_images").delete().eq("listing_id", listingId);

  if (data.imagePaths.length > 0) {
    const { error: imagesError } = await supabase.from("listing_images").insert(
      data.imagePaths.map((path, index) => ({
        listing_id: listingId,
        storage_path: path,
        sort_order: index,
      })),
    );
    if (imagesError) {
      logger.error("updateListing: gambar gagal diperbarui", {
        error: imagesError.message,
        listingId,
      });
    }
  }

  // 7. Sinkron inventaris barter (atomik di database). Listing yang tidak
  //    lagi dibarter melepas tautan inventarisnya di fungsi yang sama.
  await syncListingInventory(supabase, listingId);

  // 8. Revalidasi
  revalidatePath("/panen");
  revalidatePath("/jelajah");
  revalidatePath(`/jelajah/${listingId}`);
  revalidatePath(`/panen/${listingId}/ubah`);

  return ok();
}

/**
 * Menyamakan item inventaris tertaut dengan listing — `sync_listing_inventory`.
 * Kegagalannya tidak menggagalkan listing yang sudah tersimpan, tetapi
 * dicatat: barang barter yang tidak masuk inventaris tidak dapat ditawarkan.
 */
async function syncListingInventory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  listingId: string,
): Promise<void> {
  const { error } = await supabase.rpc(
    "sync_listing_inventory" as never,
    {
      p_listing_id: listingId,
    } as never,
  );
  if (error) {
    logger.error("listing.syncListingInventory gagal", { code: error.code, listingId });
  }
}

/**
 * Ambil daftar kategori untuk dropdown form.
 */
export async function getCategories(): Promise<
  ActionResult<
    {
      id: string;
      name: string;
      parentId: string | null;
      defaultUnit: string;
      sortOrder: number;
    }[]
  >
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, parent_id, default_unit, sort_order")
    .order("sort_order");

  if (error) {
    logger.error("getCategories error", { error: error.message });
    return err("UNKNOWN");
  }

  return ok(
    (data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      parentId: c.parent_id,
      defaultUnit: c.default_unit,
      sortOrder: c.sort_order,
    })),
  );
}

export async function createListingAndRedirect(input: unknown): Promise<void> {
  const result = await createListing(input);
  if (result.ok) {
    redirect("/panen");
  }
}

const priceHintSchema = z.object({ categoryId: z.string().min(1).max(64) });

/**
 * Rentang harga pasar untuk panel di form listing — MKT-05. Baca-saja;
 * dipanggil setiap kali kategori di form berganti. Gagal → `null`, form
 * tetap dapat disimpan.
 */
export async function getPriceHint(
  input: unknown,
): Promise<ActionResult<PriceRange | null>> {
  await requireOnboardedUser(); // 1

  const parsed = priceHintSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  // 3 — data acuan publik untuk pengguna terautentikasi; 4 — tanpa mutasi.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_price_range", {
    p_category_id: parsed.data.categoryId,
  });
  const row = data?.[0];
  if (error || !row) return ok(null);

  return ok({
    min: row.price_min,
    max: row.price_max,
    avg: row.price_avg,
    unit: row.unit,
    source: row.source,
    observedAt: row.observed_at,
    isInternalFallback: row.is_internal_fallback,
  });
}
