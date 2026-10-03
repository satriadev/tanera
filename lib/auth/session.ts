import "server-only";

import { cache } from "react";

import { DEV_AUTH_BYPASS, DEV_USER } from "@/lib/mock/devAuth";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/domain";

/**
 * Pembacaan sesi di sisi server.
 *
 * Dibungkus `cache()` agar beberapa komponen dalam satu permintaan tidak
 * memanggil Supabase berulang kali.
 */

export type SessionUser = {
  id: string;
  email: string | null;
  emailVerified: boolean;
  /** Null berarti onboarding belum selesai. */
  onboardedAt: string | null;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: AppRole;
  trustScore: number;
  searchRadiusM: number;
};

/** Pengguna yang masuk, atau `null`. Tidak pernah melempar. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return DEV_AUTH_BYPASS ? DEV_USER : null;

  // Tabel `profiles` belum ada sampai migrasi pertama dijalankan. Sampai itu,
  // profil dianggap belum terbentuk dan pengguna diarahkan ke onboarding.
  // Setelah migrasi ada, hapus blok try/catch ini.
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "username, full_name, avatar_url, role, trust_score, search_radius_m, onboarded_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
    onboardedAt: profile?.onboarded_at ?? null,
    username: profile?.username ?? null,
    fullName: profile?.full_name ?? user.email?.split("@")[0] ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    role: (profile?.role as AppRole | undefined) ?? "member",
    trustScore: profile?.trust_score ?? 60,
    searchRadiusM: profile?.search_radius_m ?? 5000,
  };
});

export function isOnboarded(user: SessionUser): boolean {
  return user.onboardedAt !== null;
}

export function hasRole(user: SessionUser, ...roles: AppRole[]): boolean {
  return roles.includes(user.role);
}
