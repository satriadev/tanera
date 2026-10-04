"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { requireVerifiedUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "../schema";

/**
 * Menyelesaikan proses onboarding pengguna.
 *
 * Mengikuti 5 tahap Server Action:
 * 1. Autentikasi (wajib login dan email terverifikasi)
 * 2. Validasi skema masukan (Zod)
 * 3. Otorisasi domain (pemeriksaan keunikan username)
 * 4. Mutasi database (RPC set_private_location & perbarui tabel profiles)
 * 5. Invalidasi cache rute terkait
 */
export async function completeOnboarding(input: unknown): Promise<ActionResult<boolean>> {
  // 1. Autentikasi
  const user = await requireVerifiedUser();

  // 2. Validasi masukan
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return err("VALIDATION_FAILED", parsed.error.flatten().fieldErrors);
  }

  const { fullName, username, lat, lng, areaLabel, address, radiusKm } = parsed.data;
  const normalizedUsername = username.toLowerCase();

  const supabase = await createClient();

  // 3. Otorisasi domain: cek apakah username sudah dipakai pengguna lain
  const { data: existingUser, error: checkError } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", normalizedUsername)
    .neq("id", user.id)
    .maybeSingle();

  if (checkError) {
    return err("UNKNOWN");
  }

  if (existingUser) {
    return err("VALIDATION_FAILED", {
      username: ["Username ini sudah dipakai oleh pengguna lain."],
    });
  }

  // 4. Mutasi: simpan lokasi presisi terenkripsi via RPC
  const { error: locationError } = await supabase.rpc("set_private_location", {
    p_lat: lat,
    p_lng: lng,
    p_address_detail: address,
  });

  if (locationError) {
    return err("UNKNOWN");
  }

  // Perbarui data identitas & radius jelajah di tabel profiles
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      username: normalizedUsername,
      area_label: areaLabel,
      search_radius_m: Math.round(radiusKm * 1000),
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (profileError) {
    return err("UNKNOWN");
  }

  // 5. Invalidasi cache
  revalidatePath("/", "layout");
  revalidatePath("/onboarding");
  revalidatePath("/beranda");

  return ok(true);
}
