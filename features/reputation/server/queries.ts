import "server-only";

import { notFound } from "next/navigation";

import { REVIEW_WINDOW_DAYS } from "@/lib/config/constants";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { loadTradeData } from "@/lib/trade/data";

import type {
  PublicProfile,
  ReviewPageData,
  ReviewView,
  TrustScoreEventView,
} from "../types";
import { mapProfileToDomain } from "./mappers";

/**
 * Kueri ulasan — BR-11.
 *
 * Data dari `loadTradeData` (reviews, transaksi, profil). Kelayakan ditegakkan trigger `reviews_check_eligibility`; pemeriksaan di
 * sini hanya untuk menampilkan keadaan yang tepat sebelum formulir diisi.
 */
export async function getReviewPage(transactionId: string): Promise<ReviewPageData> {
  const { user, db } = await loadTradeData({ transactionIds: [transactionId] });
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) notFound();

  const listing = db.listings.find((l) => l.id === tx.listing_id);
  const review = db.reviews.find((r) => r.transaction_id === tx.id);
  const deliveryIds = db.deliveries
    .filter((d) => d.transaction_id === tx.id)
    .map((d) => d.id);
  const closesAt = tx.completed_at
    ? new Date(
        new Date(tx.completed_at).getTime() + REVIEW_WINDOW_DAYS * 86_400_000,
      ).toISOString()
    : null;

  let eligibility: ReviewPageData["eligibility"] = "eligible";
  if (tx.buyer_id !== user.id || tx.type !== "sale") eligibility = "not_buyer";
  else if (tx.status !== "completed") eligibility = "not_completed";
  else if (review) eligibility = "already_reviewed";
  else if (closesAt && Date.now() > new Date(closesAt).getTime())
    eligibility = "window_closed";

  return {
    transactionId: tx.id,
    listingTitle: listing?.title ?? "Listing",
    sellerName: db.profiles.find((p) => p.id === tx.supplier_id)?.full_name ?? "Penjual",
    eligibility,
    // Hanya saran dari AI (`model` terisi) yang ditanyakan — saran umum
    // pengganti saat AI gagal bukan "Saran Logistik AI".
    usedLogisticsAdvice: db.logistics_advices.some(
      (a) => deliveryIds.includes(a.delivery_id) && a.model !== null,
    ),
    closesAt,
    existing: review
      ? toReviewView(
          review,
          db.profiles.find((p) => p.id === review.reviewer_id)?.full_name,
        )
      : null,
  };
}

/** Ulasan yang diterima penjual untuk satu transaksi — `null` bila belum ada. */
export async function getTransactionReview(
  transactionId: string,
): Promise<ReviewView | null> {
  const { user, db } = await loadTradeData({ transactionIds: [transactionId] });
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) return null;
  const review = db.reviews.find((r) => r.transaction_id === tx.id);
  if (!review) return null;
  const name =
    review.reviewer_id === user.id
      ? "Anda"
      : db.profiles.find((p) => p.id === review.reviewer_id)?.full_name;
  return toReviewView(review, name);
}

function toReviewView(
  row: {
    honesty_rating: number;
    quality_rating: number;
    body: string | null;
    created_at: string;
  },
  reviewerName: string | null | undefined,
): ReviewView {
  return {
    honestyRating: row.honesty_rating,
    qualityRating: row.quality_rating,
    body: row.body,
    reviewerName: reviewerName ?? "Pembeli",
    createdAt: row.created_at,
  };
}

/* --- Profil publik --------------------------------------------------------- */

/**
 * Mengambil profil publik pengguna berdasarkan username unik.
 * Terbuka untuk umum (guest) sesuai SPEC.md §4.1 dan DATABASE.md §profiles.
 */
export async function getPublicProfileByUsername(
  username: string,
): Promise<PublicProfile | null> {
  const normalizedUsername = username.trim().toLowerCase();

  try {
    const supabase = await createClient();

    // 1. Ambil baris profil
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, bio, area_label, role, created_at, trust_score, completed_transactions, completed_barters, honesty_score, quality_score, education_score",
      )
      // `eq`, bukan `ilike`: di `ilike` karakter `_` adalah wildcard, sehingga
      // /profil/a_b bisa cocok dengan profil "axb". Username selalu huruf kecil.
      .eq("username", normalizedUsername)
      .maybeSingle();

    if (profileError || !profile) {
      return null;
    }

    // 2. Ambil lencana yang sudah diraih (user_badges)
    const { data: userBadges } = await supabase
      .from("user_badges")
      .select("badge_code, earned_at")
      .eq("user_id", profile.id);

    // 3. Ambil ulasan yang diterima pengguna ini sebagai penjual (reviews)
    // Sesuai BR-11: reviews diarahkan ke reviewee_id (penjual)
    const { data: reviews } = await supabase
      .from("reviews")
      .select(
        `id, honesty_rating, quality_rating, body, ai_advice_helpful, created_at,
         reviewer:profiles!reviews_reviewer_id_fkey(id, username, full_name, avatar_url, trust_score)`,
      )
      .eq("reviewee_id", profile.id)
      .order("created_at", { ascending: false });

    return mapProfileToDomain(
      profile,
      userBadges ?? [],
      (reviews as unknown as Parameters<typeof mapProfileToDomain>[2]) ?? [],
    );
  } catch {
    return null;
  }
}

/* --- Riwayat Trust Score (AUTH-07) ---------------------------------------- */

/**
 * Riwayat peristiwa skor milik pengguna yang sedang masuk. RLS
 * `trust_score_events_select_own` membatasi baris ke pemiliknya; filter
 * `user_id` tetap dipasang agar niatnya terbaca. Bukan pemilik → null.
 */
export async function listOwnTrustScoreEvents(
  profileId: string,
): Promise<TrustScoreEventView[] | null> {
  const user = await getCurrentUser();
  if (!user || user.id !== profileId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trust_score_events")
    .select("id, source, component, delta, reason, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return [];

  return data.map((row) => ({
    id: row.id,
    source: row.source,
    component: row.component,
    delta: Number(row.delta),
    reason: row.reason,
    createdAt: row.created_at,
  }));
}
