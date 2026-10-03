import "server-only";

import { createClient } from "@/lib/supabase/server";
import { mapProfileToDomain } from "./mappers";
import type { PublicProfile } from "../types";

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
      .ilike("username", normalizedUsername)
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
