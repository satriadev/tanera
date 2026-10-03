import { z } from "zod";

import {
  DEFAULT_SEARCH_RADIUS_KM,
  MAX_SEARCH_RADIUS_KM,
  CATALOG_PAGE_SIZE,
} from "@/lib/config/constants";
import type { MarketplaceSearchParams, MarketplaceSort } from "./types";

export const marketplaceSortSchema = z.enum(["nearest", "cheapest", "newest", "trust"]);

export const marketplaceTradeModeSchema = z.enum(["all", "sell", "barter", "both"]);

export const marketplaceQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  query: z.string().trim().max(100).optional(),
  mode: marketplaceTradeModeSchema.optional(),
  tradeMode: marketplaceTradeModeSchema.optional(),
  category: z.string().optional(),
  categoryId: z.string().optional(),
  radius: z.coerce.number().min(1).max(MAX_SEARCH_RADIUS_KM).optional(),
  radiusKm: z.coerce.number().min(1).max(MAX_SEARCH_RADIUS_KM).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: marketplaceSortSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

/**
 * Mem-parse search params dari URL menjadi objek MarketplaceSearchParams yang aman.
 * Nilai tidak valid akan otomatis jatuh ke nilai default yang aman (tidak melempar error).
 */
export function parseMarketplaceParams(
  rawParams?: Record<string, string | string[] | undefined> | null,
): MarketplaceSearchParams {
  if (!rawParams) {
    return {
      radiusKm: DEFAULT_SEARCH_RADIUS_KM,
      sort: "nearest",
      page: 1,
      limit: CATALOG_PAGE_SIZE,
    };
  }

  // Normalisasi string[] ke string
  const flat: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawParams)) {
    flat[key] = Array.isArray(value) ? value[0] : value;
  }

  const parsed = marketplaceQuerySchema.safeParse(flat);
  if (!parsed.success) {
    return {
      radiusKm: DEFAULT_SEARCH_RADIUS_KM,
      sort: "nearest",
      page: 1,
      limit: CATALOG_PAGE_SIZE,
    };
  }

  const data = parsed.data;

  // Nilai query
  const query = data.q || data.query || undefined;

  // Nilai mode
  const rawMode = data.mode || data.tradeMode || "all";
  const tradeMode = rawMode === "all" ? undefined : rawMode;

  // Nilai category
  const categoryId = data.category || data.categoryId || undefined;

  // Radius dibatasi maksimal 25 km per aturan bisnis BR-12
  const rawRadius = data.radius || data.radiusKm || DEFAULT_SEARCH_RADIUS_KM;
  const radiusKm = Math.min(Math.max(1, rawRadius), MAX_SEARCH_RADIUS_KM);

  // Sorting
  const sort: MarketplaceSort = data.sort || "nearest";

  // Min / max price
  let minPrice = data.minPrice !== undefined ? Math.round(data.minPrice) : undefined;
  let maxPrice = data.maxPrice !== undefined ? Math.round(data.maxPrice) : undefined;

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    const temp = minPrice;
    minPrice = maxPrice;
    maxPrice = temp;
  }

  const page = data.page || 1;
  const limit = data.limit || CATALOG_PAGE_SIZE;

  return {
    query: query || undefined,
    tradeMode: tradeMode || "all",
    categoryId: categoryId || undefined,
    radiusKm,
    minPrice,
    maxPrice,
    sort,
    page,
    limit,
  };
}
