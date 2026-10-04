import "server-only";

import type { BadgeCode } from "@/types/domain";

import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import {
  mapRowToListingSummary,
  mapRowToListingDetail,
  mapRowToListingPreview,
  mapRowToMapItem,
} from "./mappers";
import type { CoverageArea } from "@/components/shared/CoverageMap";
import type { ListingPreview } from "@/components/shared/ListingPreviewCard";
import type { PriceRange } from "@/components/shared/PriceEstimate";
import { AppError } from "@/lib/errors";
import type {
  ListingSummary,
  MarketplaceDetail,
  MarketplaceMapItem,
  MarketplaceSearchParams,
} from "../types";

/**
 * Kueri katalog — MKT-03 sampai MKT-05. Sumber data: Supabase.
 *
 * Tidak ada lagi jatuh ke data tiruan saat kueri gagal: di produksi, error
 * database yang tampil sebagai katalog palsu jauh lebih berbahaya daripada
 * halaman error. Kegagalan dilempar sebagai `AppError` dan ditangani
 * `app/error.tsx`.
 */

/** Titik pusat katalog: titik publik (ter-snap) dan radius jelajah pengguna. */
export type SearchOrigin = { lat: number; lng: number; radiusM: number };

export async function getSearchOrigin(): Promise<SearchOrigin | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_search_origin");
  if (error) {
    logger.error("marketplace.getSearchOrigin gagal", { code: error.code });
    throw new AppError("UNKNOWN", { cause: error });
  }
  const row = (
    data as unknown as { lat: number; lng: number; radius_m: number }[] | null
  )?.[0];
  return row ? { lat: row.lat, lng: row.lng, radiusM: row.radius_m } : null;
}

type NearbyListingRpcRow = {
  id: string;
  title: string;
  category_id: string;
  category_name: string | null;
  unit: string;
  quantity_available: number;
  trade_mode: string;
  price_per_unit: number | null;
  harvest_date: string | null;
  area_label: string | null;
  distance_m: number | null;
  image_path: string | null;
  supplier_id: string;
  supplier_username: string;
  supplier_name: string;
  supplier_trust_score: number;
  created_at: string;
  approx_lat: number;
  approx_lng: number;
  total_count: number;
};

async function fetchNearby(
  params: MarketplaceSearchParams,
  origin: SearchOrigin,
): Promise<NearbyListingRpcRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("nearby_listings", {
    p_lat: origin.lat,
    p_lng: origin.lng,
    p_radius_m: Math.round(params.radiusKm * 1000),
    p_trade_mode:
      params.tradeMode && params.tradeMode !== "all" ? params.tradeMode : undefined,
    p_category_id: params.categoryId || undefined,
    p_query: params.query || undefined,
    p_min_price: params.minPrice || undefined,
    p_max_price: params.maxPrice || undefined,
    p_sort: params.sort,
    p_limit: params.limit,
    p_offset: (params.page - 1) * params.limit,
  });
  if (error) {
    logger.error("marketplace.nearby_listings gagal", { code: error.code });
    throw new AppError("UNKNOWN", { cause: error });
  }
  return (data ?? []) as unknown as NearbyListingRpcRow[];
}

function toSummary(row: NearbyListingRpcRow): ListingSummary {
  return mapRowToListingSummary({ ...row, status: "active" });
}

/**
 * Panen terdekat dari titik pengguna. `origin` null berarti pengguna belum
 * punya titik lokasi — halaman menampilkan ajakan mengatur lokasi, bukan
 * katalog dari titik tebakan.
 */
export async function getNearbyListings(params: MarketplaceSearchParams): Promise<{
  items: ListingSummary[];
  total: number;
  origin: SearchOrigin | null;
}> {
  const origin = await getSearchOrigin();
  if (!origin) return { items: [], total: 0, origin: null };

  const rows = await fetchNearby(params, origin);
  return {
    items: rows.map(toSummary),
    total: Number(rows[0]?.total_count ?? 0),
    origin,
  };
}

/**
 * Penanda peta katalog. Koordinat berasal dari `approx_point` listing yang
 * sudah ter-snap ±300 m; tetap dilewatkan `snapToGrid` di mapper sebagai
 * lapis kedua.
 */
export async function getNearbyMapListings(params: MarketplaceSearchParams): Promise<{
  items: MarketplaceMapItem[];
  origin: SearchOrigin | null;
}> {
  const origin = await getSearchOrigin();
  if (!origin) return { items: [], origin: null };

  const rows = await fetchNearby({ ...params, page: 1, limit: 50 }, origin);
  return {
    items: rows.map((row) =>
      mapRowToMapItem(toSummary(row), { lat: row.approx_lat, lng: row.approx_lng }),
    ),
    origin,
  };
}

/**
 * Mengambil detail lengkap listing untuk halaman produk /jelajah/[listingId].
 * Kolom disebut eksplisit TANPA barter_reference_value (BR-09).
 */
export async function getListingDetail(
  id: string,
  currentUserId?: string,
): Promise<MarketplaceDetail | null> {
  try {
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
        area_label,
        status,
        created_at,
        updated_at,
        category:categories (
          id,
          name
        ),
        listing_images (
          id,
          storage_path,
          sort_order
        ),
        supplier:profiles!listings_supplier_id_fkey (
          id,
          username,
          full_name,
          avatar_url,
          trust_score,
          area_label,
          completed_transactions
        )
      `,
      )
      .eq("id", id)
      .single();

    if (error) {
      // PGRST116: tidak ada baris. 22P02: ID bukan UUID (tautan rusak).
      if (error.code === "PGRST116" || error.code === "22P02") return null;
      logger.error("marketplace.getListingDetail gagal", { code: error.code });
      throw new AppError("UNKNOWN", { cause: error });
    }

    if (!data) return null;

    const supplierObj = Array.isArray(data.supplier) ? data.supplier[0] : data.supplier;
    const isOwner = Boolean(currentUserId && supplierObj?.id === currentUserId);
    if (data.status !== "active" && !isOwner) {
      return null;
    }

    const detail = mapRowToListingDetail({
      ...data,
      category: Array.isArray(data.category) ? data.category[0] : data.category,
      images: data.listing_images ?? [],
      supplier: supplierObj,
    });
    if (!supplierObj) return detail;

    // MKT-07 / SPEC §9.9: lencana dan ulasan penjual. Ulasan disaring per
    // penjual, bukan per listing — `transactions` hanya terbaca pihaknya.
    const [badgesRes, reviewsRes] = await Promise.all([
      supabase.from("user_badges").select("badge_code").eq("user_id", supplierObj.id),
      supabase
        .from("reviews")
        .select("id, reviewer_id, honesty_rating, quality_rating, body, created_at")
        .eq("reviewee_id", supplierObj.id)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);
    const reviews = reviewsRes.data ?? [];
    const reviewerIds = [...new Set(reviews.map((r) => r.reviewer_id))];
    const { data: reviewers } = reviewerIds.length
      ? await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", reviewerIds)
      : { data: [] };

    return {
      ...detail,
      supplier: {
        ...detail.supplier,
        badges: (badgesRes.data ?? []).map((b) => b.badge_code as BadgeCode),
      },
      reviews: reviews.map((r) => {
        const reviewer = reviewers?.find((p) => p.id === r.reviewer_id);
        return {
          id: r.id,
          buyerName: reviewer?.full_name ?? "Pembeli",
          buyerAvatarUrl: reviewer?.avatar_url ?? null,
          rating: Math.round((r.honesty_rating + r.quality_rating) / 2),
          comment: r.body,
          createdAt: r.created_at,
        };
      }),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("marketplace.getListingDetail pengecualian", {
      err: err instanceof Error ? err.message : String(err),
    });
    throw new AppError("UNKNOWN", { cause: err });
  }
}

/**
 * Mengambil daftar kategori produk untuk filter dropdown.
 */
export async function listCategories(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name")
    .is("parent_id", null)
    .order("sort_order", { ascending: true });

  if (error) {
    logger.error("marketplace.listCategories gagal", { code: error.code });
    throw new AppError("UNKNOWN", { cause: error });
  }
  return data;
}

/**
 * Rentang harga pasar satu kategori — MKT-05, lewat `get_price_range()`.
 * Fungsi itu sendiri jatuh ke nilai acuan internal bila cache pasar kosong.
 * Gagal (mis. kategori dari data tiruan) → null, panel menampilkan keadaan kosong.
 */
export async function getPriceRange(categoryId: string): Promise<PriceRange | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_price_range", {
      p_category_id: categoryId,
    });
    const row = data?.[0];
    if (error || !row) return null;
    return {
      min: row.price_min,
      max: row.price_max,
      avg: row.price_avg,
      unit: row.unit,
      source: row.source,
      observedAt: row.observed_at,
      isInternalFallback: row.is_internal_fallback,
    };
  } catch {
    return null;
  }
}

/**
 * Panen terkini untuk landing — lewat `latest_public_listings()`, dapat
 * dibaca pengunjung anonim. Pengunjung tidak punya titik, jadi tanpa jarak.
 *
 * Landing tidak boleh gagal karena database: error dicatat lalu bagian itu
 * menampilkan keadaan kosong.
 */
export async function listLatestPublicListings(limit = 6): Promise<ListingPreview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("latest_public_listings", {
    p_limit: limit,
  });

  if (error) {
    logger.error("marketplace.listLatestPublicListings gagal", { code: error.code });
    return [];
  }
  return data.map(mapRowToListingPreview);
}

/**
 * Sebaran listing aktif per label area — lewat `coverage_areas()`.
 * Titiknya rata-rata koordinat yang sudah ter-snap, bukan alamat.
 */
export async function listCoverageAreas(limit = 8): Promise<CoverageArea[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("coverage_areas", { p_limit: limit });

  if (error) {
    logger.error("marketplace.listCoverageAreas gagal", { code: error.code });
    return [];
  }
  return data.map((row) => ({
    area: row.area_label,
    lat: row.approx_lat,
    lng: row.approx_lng,
    listings: row.listing_count,
  }));
}
