import "server-only";

import { createClient } from "@/lib/supabase/server";
import { mapProfileToDomain } from "./mappers";
import type { PublicProfile } from "../types";

/**
 * Data contoh untuk fallback saat database lokal/staging belum dimigrasi
 * atau untuk keperluan preview rute.
 */
function getMockPublicProfile(username: string): PublicProfile {
  return {
    id: "mock-user-1",
    username,
    fullName: username === "budis" ? "Budi Santoso" : `Warga @${username}`,
    avatarUrl: null,
    bio: "Petani sayuran hidroponik dan tanaman rempah organik di pekarangan rumah. Gemar berbagi bibit dan bertukar hasil panen lokal.",
    areaLabel: "Sleman, DI Yogyakarta",
    role: "member",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 120).toISOString(),
    trustScore: 82,
    completedTransactions: 14,
    completedBarters: 6,
    components: {
      honesty: 88,
      quality: 80,
      education: 72,
    },
    badges: [
      {
        code: "new_resident",
        name: "Warga Baru",
        description: "Pengguna yang baru bergabung dan belum menyelesaikan transaksi.",
        earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 120).toISOString(),
        isEarned: true,
      },
      {
        code: "trusted_neighbor",
        name: "Tetangga Terpercaya",
        description:
          "Menunjukkan rekam jejak transaksi yang aman dan tepercaya di lingkungan.",
        earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString(),
        isEarned: true,
      },
      {
        code: "community_pillar",
        name: "Pilar Komunitas",
        description:
          "Warga teladan dengan reputasi tinggi dan kontribusi besar dalam transaksi.",
        earnedAt: null,
        isEarned: false,
      },
      {
        code: "knowledge_keeper",
        name: "Penjaga Ilmu",
        description:
          "Warga yang aktif membagikan ilmu bertani dan menjawab pertanyaan di forum.",
        earnedAt: null,
        isEarned: false,
      },
      {
        code: "fair_barter_partner",
        name: "Mitra Barter Adil",
        description:
          "Menyelesaikan pertukaran hasil panen dengan adil dan memuaskan kedua pihak.",
        earnedAt: null,
        isEarned: false,
      },
    ],
    reviews: [
      {
        id: "rev-1",
        reviewer: {
          id: "rev-user-1",
          username: "siti_kebun",
          fullName: "Siti Rahma",
          avatarUrl: null,
          trustScore: 86,
        },
        honestyRating: 5,
        qualityRating: 5,
        body: "Sayuran hidroponik selada dan kangkungnya sangat segar, baru dipetik saat diantar. Timbangan pas dan komunikasi pengantaran sangat lancar.",
        aiAdviceHelpful: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
      },
      {
        id: "rev-2",
        reviewer: {
          id: "rev-user-2",
          username: "dewi_lestari",
          fullName: "Dewi Lestari",
          avatarUrl: null,
          trustScore: 78,
        },
        honestyRating: 5,
        qualityRating: 4,
        body: "Pak Budi sangat ramah dan tepat waktu. Cabai rawit merah segar dan pedas mantap.",
        aiAdviceHelpful: null,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 24).toISOString(),
      },
    ],
  };
}

/**
 * Mengambil profil publik pengguna berdasarkan username unik.
 * Terbuka untuk umum (guest) sesuai SPEC.md §4.1.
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
      .ilike("username", normalizedUsername)
      .maybeSingle();

    if (profileError || !profile) {
      // Jika di lingkungan dev/demo belum ada baris profil asli di db,
      // sediakan mock profil agar UI profil dapat ditinjau
      if (normalizedUsername === "budis" || normalizedUsername === "demo") {
        return getMockPublicProfile(normalizedUsername);
      }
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
    // Fallback jika database belum aktif atau belum terkoneksi
    if (normalizedUsername === "budis" || normalizedUsername === "demo") {
      return getMockPublicProfile(normalizedUsername);
    }
    return null;
  }
}
