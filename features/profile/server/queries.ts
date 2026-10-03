import "server-only";

import { requireVerifiedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import type { UserProfileDetail, UserLocationDetail } from "../types";

export async function getOwnProfile(): Promise<UserProfileDetail> {
  const user = await requireVerifiedUser();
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
  const user = await requireVerifiedUser();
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
