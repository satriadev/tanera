import "server-only";

import { getCurrentUser } from "@/lib/auth/session";
import { PROFILE_SUMMARY_COLUMNS, toUserSummary } from "@/lib/profile";
import { STORAGE_BUCKETS, publicStorageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

import type { BarterComposerData } from "../types";
import { loadBarterContext } from "./arbiter";

/**
 * Kueri komposer barter.
 *
 *   · listing  : `trade_listings` — TANPA `barter_reference_value` (BR-09)
 *   · nilai acuan per satuan : `get_price_range(category_id)`; bila
 *     `is_internal_fallback`, label sumbernya `nilai acuan internal`
 *     (SPEC.md §9.10)
 *   · inventaris: `inventory_items` milik pengguna (RLS hanya pemilik),
 *     `quantity > 0`
 */

export type BarterComposerResult =
  | { status: "ready"; data: BarterComposerData }
  | { status: "not_found" | "own_listing" | "not_barterable" | "unavailable" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getBarterComposer(
  listingId: string,
): Promise<BarterComposerResult> {
  const user = await getCurrentUser();
  if (!user || !UUID.test(listingId)) return { status: "not_found" };

  const context = await loadBarterContext(user.id, listingId);
  if (!context) return { status: "not_found" };
  const { listing } = context;
  if (listing.supplier_id === user.id) return { status: "own_listing" }; // BR-03
  if (listing.trade_mode === "sell") return { status: "not_barterable" };
  if (listing.status !== "active" || context.referenceValuePerUnit === null) {
    return { status: "unavailable" };
  }

  const supabase = await createClient();
  const { data: supplier } = await supabase
    .from("profiles")
    .select(PROFILE_SUMMARY_COLUMNS)
    .eq("id", listing.supplier_id)
    .maybeSingle();

  return {
    status: "ready",
    data: {
      listing: {
        id: listing.id,
        title: listing.title,
        unit: listing.unit,
        imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, listing.image_path),
        tradeMode: listing.trade_mode,
        quantityAvailable: Math.max(
          0,
          listing.quantity_available - listing.quantity_reserved,
        ),
        referenceValuePerUnit: context.referenceValuePerUnit,
        referenceSource: context.referenceSource,
        categoryName: listing.category_name ?? "Lainnya",
      },
      supplier: toUserSummary(supplier ?? undefined),
      inventory: context.inventory.map((item) => ({
        id: item.id,
        name: item.name,
        unit: item.unit,
        quantity: item.quantity,
        valuePerUnit: item.reference_value_per_unit,
        categoryName: item.category_name,
      })),
    },
  };
}
