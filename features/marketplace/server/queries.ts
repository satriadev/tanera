import "server-only";

import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import {
  mapRowToListingSummary,
  mapRowToListingDetail,
  mapRowToMapItem,
} from "./mappers";
import {
  getMockNearbyListings,
  getMockListingDetail,
  getMockMapListings,
  MOCK_CATEGORIES,
  MOCK_USER_APPROX_LOCATION,
  mockCatalogListings,
} from "./mock";
import type { PriceRange } from "@/components/shared/PriceEstimate";
import type {
  ListingSummary,
  MarketplaceDetail,
  MarketplaceMapItem,
  MarketplaceSearchParams,
} from "../types";

const USE_MOCK = !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("supabase.co");

/**
 * Mengambil daftar panen terdekat berdasarkan radius dan filter.
 * Memanggil fungsi RPC PostGIS `nearby_listings` di database.
 */
export async function getNearbyListings(params: MarketplaceSearchParams): Promise<{
  items: ListingSummary[];
  total: number;
}> {
  if (USE_MOCK) {
    logger.info("marketplace.getNearbyListings: menggunakan mock", { params });
    return getMockNearbyListings(params);
  }

  try {
    const supabase = await createClient();

    // Dapatkan titik approx pengguna yang sedang masuk dari profil
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let userLat = MOCK_USER_APPROX_LOCATION.lat;
    let userLng = MOCK_USER_APPROX_LOCATION.lng;

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("approx_point")
        .eq("id", user.id)
        .single();

      if (profile?.approx_point && typeof profile.approx_point === "object") {
        const pt = profile.approx_point as { coordinates?: [number, number] };
        if (Array.isArray(pt.coordinates) && pt.coordinates.length >= 2) {
          userLng = pt.coordinates[0];
          userLat = pt.coordinates[1];
        }
      }
    }

    const tradeModeParam =
      params.tradeMode && params.tradeMode !== "all" ? params.tradeMode : null;

    const { data, error } = await supabase.rpc("nearby_listings", {
      p_lat: userLat,
      p_lng: userLng,
      p_radius_m: params.radiusKm * 1000,
      p_trade_mode: tradeModeParam,
      p_category_id: params.categoryId || null,
      p_query: params.query || null,
      p_min_price: params.minPrice || null,
      p_max_price: params.maxPrice || null,
      p_sort: params.sort,
      p_limit: params.limit,
      p_offset: (params.page - 1) * params.limit,
    });

    if (error) {
      logger.warn("marketplace.getNearbyListings RPC gagal, jatuh ke mock", {
        error: error.message,
      });
      return getMockNearbyListings(params);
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
    };

    const rows = (data ?? []) as unknown as NearbyListingRpcRow[];
    const items = rows.map((row) =>
      mapRowToListingSummary({
        id: row.id,
        title: row.title,
        category_id: row.category_id,
        category_name: row.category_name,
        unit: row.unit,
        quantity_available: row.quantity_available,
        trade_mode: row.trade_mode,
        price_per_unit: row.price_per_unit,
        harvest_date: row.harvest_date,
        area_label: row.area_label,
        distance_m: row.distance_m,
        image_path: row.image_path,
        supplier_id: row.supplier_id,
        supplier_username: row.supplier_username,
        supplier_name: row.supplier_name,
        supplier_trust_score: row.supplier_trust_score,
        created_at: row.created_at,
        status: "active",
      }),
    );

    return { items, total: items.length };
  } catch (err: unknown) {
    logger.warn("marketplace.getNearbyListings pengecualian, jatuh ke mock", {
      err: err instanceof Error ? err.message : String(err),
    });
    return getMockNearbyListings(params);
  }
}

/**
 * Mengambil daftar listing untuk penanda peta katalog (Fase 8).
 * Titik koordinat selalu berupa koordinat ter-snap (approx).
 */
export async function getNearbyMapListings(
  params: MarketplaceSearchParams,
): Promise<MarketplaceMapItem[]> {
  if (USE_MOCK) {
    logger.info("marketplace.getNearbyMapListings: menggunakan mock", { params });
    return getMockMapListings(params);
  }

  try {
    const { items } = await getNearbyListings(params);
    return items.map((item) =>
      mapRowToMapItem(item, {
        lat: MOCK_USER_APPROX_LOCATION.lat,
        lng: MOCK_USER_APPROX_LOCATION.lng,
      }),
    );
  } catch (err) {
    logger.warn("marketplace.getNearbyMapListings gagal, jatuh ke mock", {
      err: err instanceof Error ? err.message : String(err),
    });
    return getMockMapListings(params);
  }
}

/**
 * Mengambil detail lengkap listing untuk halaman produk /jelajah/[listingId].
 * Kolom disebut eksplisit TANPA barter_reference_value (BR-09).
 */
export async function getListingDetail(
  id: string,
  currentUserId?: string,
): Promise<MarketplaceDetail | null> {
  if (USE_MOCK) {
    logger.info("marketplace.getListingDetail: menggunakan mock", { id });
    return getMockListingDetail(id);
  }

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
          area_label
        )
      `,
      )
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      logger.warn("marketplace.getListingDetail error, jatuh ke mock", {
        error: error.message,
      });
      return getMockListingDetail(id);
    }

    if (!data) return null;

    const supplierObj = Array.isArray(data.supplier) ? data.supplier[0] : data.supplier;
    const isOwner = Boolean(currentUserId && supplierObj?.id === currentUserId);
    if (data.status !== "active" && !isOwner) {
      return null;
    }

    return mapRowToListingDetail({
      ...data,
      category: Array.isArray(data.category) ? data.category[0] : data.category,
      images: data.listing_images ?? [],
      supplier: supplierObj,
    });
  } catch (err) {
    logger.warn("marketplace.getListingDetail exception, jatuh ke mock", {
      err: err instanceof Error ? err.message : String(err),
    });
    return getMockListingDetail(id);
  }
}

/**
 * Mengambil daftar kategori produk untuk filter dropdown.
 */
export async function listCategories(): Promise<{ id: string; name: string }[]> {
  if (USE_MOCK) {
    return MOCK_CATEGORIES;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name")
      .is("parent_id", null)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      return MOCK_CATEGORIES;
    }

    return data;
  } catch {
    return MOCK_CATEGORIES;
  }
}

/**
 * Detail listing + nilai acuan barter, untuk diteruskan ke modul transaksi,
 * obrolan, dan barter di SISI SERVER.
 *
 * `barterReferenceValue` adalah kolom privat (BR-09): fungsi ini hanya
 * dipanggil dari Server Action / kueri server lain dan hasilnya tidak pernah
 * dikirim apa adanya ke komponen klien.
 */
export type ListingTradeSnapshot = MarketplaceDetail & {
  barterReferenceValue: number | null;
};

export async function getListingTradeSnapshot(
  id: string,
  currentUserId?: string,
): Promise<ListingTradeSnapshot | null> {
  const detail = await getListingDetail(id, currentUserId);
  if (!detail) return null;

  const fromMock = mockCatalogListings.find((l) => l.id === id);
  if (fromMock) return { ...detail, barterReferenceValue: fromMock.barterReferenceValue };

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("listings")
      .select("barter_reference_value")
      .eq("id", id)
      .maybeSingle();
    return { ...detail, barterReferenceValue: data?.barter_reference_value ?? null };
  } catch {
    return { ...detail, barterReferenceValue: null };
  }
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
