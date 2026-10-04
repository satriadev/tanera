import "server-only";

import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import type { UserProfileDetail, UserLocationDetail } from "../types";

export async function getOwnProfile(): Promise<UserProfileDetail> {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "id, username, full_name, avatar_url, bio, phone, area_label, role, search_radius_m, interested_categories, trust_score, created_at, onboarded_at",
    )
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new AppError("NOT_FOUND", { cause: error });
  }

  return {
    id: profile.id,
    username: profile.username ?? "warga",
    fullName: profile.full_name ?? "Warga Tanera",
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    phone: profile.phone,
    areaLabel: profile.area_label,
    role: profile.role,
    trustScore: profile.trust_score,
    searchRadiusM: profile.search_radius_m,
    interestedCategories: profile.interested_categories ?? [],
    createdAt: profile.created_at,
    email: user.email,
    emailVerified: user.emailVerified,
  };
}

export async function getOwnLocationSettings(): Promise<UserLocationDetail> {
  const user = await requireUser();
  const supabase = await createClient();

  // Ambil lokasi presisi milik sendiri via RPC get_own_location
  const { data: locationData } = await supabase.rpc("get_own_location");

  const { data: profile } = await supabase
    .from("profiles")
    .select("area_label, search_radius_m")
    .eq("id", user.id)
    .single();

  const ownLocation = locationData && locationData.length > 0 ? locationData[0] : null;

  return {
    lat: ownLocation?.lat ?? -6.2088,
    lng: ownLocation?.lng ?? 106.8456,
    addressDetail: ownLocation?.address_detail ?? "",
    areaLabel: profile?.area_label ?? null,
    radiusKm: profile?.search_radius_m ? Math.round(profile.search_radius_m / 1000) : 5,
  };
}

export type BlockedUser = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  blockedAt: string;
};

/** AUTH-10 — daftar pengguna yang diblokir pengguna saat ini. */
export async function listBlockedUsers(): Promise<BlockedUser[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_blocks")
    .select("blocked_id, created_at")
    .eq("blocker_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new AppError("UNKNOWN", { cause: error });
  if (data.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url")
    .in(
      "id",
      data.map((row) => row.blocked_id),
    );
  return data.map((row) => {
    const profile = profiles?.find((p) => p.id === row.blocked_id);
    return {
      id: row.blocked_id,
      username: profile?.username ?? "",
      fullName: profile?.full_name ?? "Warga Tanera",
      avatarUrl: profile?.avatar_url ?? null,
      blockedAt: row.created_at,
    };
  });
}

/**
 * Status blokir antara pengguna saat ini dan `otherId`.
 * `byMe` = saya yang memblokir (dapat dibuka); `either` = salah satu arah.
 */
export async function getBlockStatus(
  otherId: string,
): Promise<{ byMe: boolean; either: boolean }> {
  const user = await requireUser();
  const supabase = await createClient();
  const [mine, either] = await Promise.all([
    supabase
      .from("user_blocks")
      .select("blocked_id")
      .eq("blocker_id", user.id)
      .eq("blocked_id", otherId)
      .maybeSingle(),
    supabase.rpc("is_blocked_between", { p_a: user.id, p_b: otherId }),
  ]);
  return { byMe: Boolean(mine.data), either: either.data === true };
}
