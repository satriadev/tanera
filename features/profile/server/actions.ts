"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { updateProfileSchema, updateLocationSchema } from "../schema";

/**
 * Memperbarui data profil pengguna.
 */
export async function updateProfile(input: unknown): Promise<ActionResult<boolean>> {
  // 1. Autentikasi
  const user = await requireUser();

  // 2. Validasi
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return err("VALIDATION_FAILED", parsed.error.flatten().fieldErrors);
  }

  const { fullName, bio, phone, interestedCategories } = parsed.data;

  // 4. Mutasi
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      bio: bio && bio.length > 0 ? bio : null,
      phone: phone && phone.length > 0 ? phone : null,
      interested_categories: interestedCategories,
    })
    .eq("id", user.id);

  if (error) {
    return err("UNKNOWN");
  }

  // 5. Invalidasi
  revalidatePath("/pengaturan/profil");
  revalidatePath(`/profil/${user.username}`);
  revalidatePath("/", "layout");

  return ok(true);
}

/**
 * Memperbarui lokasi presisi dan radius jelajah.
 */
export async function updateLocationSettings(
  input: unknown,
): Promise<ActionResult<boolean>> {
  // 1. Autentikasi
  const user = await requireUser();

  // 2. Validasi
  const parsed = updateLocationSchema.safeParse(input);
  if (!parsed.success) {
    return err("VALIDATION_FAILED", parsed.error.flatten().fieldErrors);
  }

  const { lat, lng, areaLabel, address, radiusKm } = parsed.data;

  // 4. Mutasi: simpan lokasi presisi via RPC
  const supabase = await createClient();
  const { error: locationError } = await supabase.rpc("set_private_location", {
    p_lat: lat,
    p_lng: lng,
    p_address_detail: address,
  });

  if (locationError) {
    return err("UNKNOWN");
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      area_label: areaLabel,
      search_radius_m: Math.round(radiusKm * 1000),
    })
    .eq("id", user.id);

  if (profileError) {
    return err("UNKNOWN");
  }

  // 5. Invalidasi
  revalidatePath("/pengaturan/lokasi");
  revalidatePath("/jelajah");
  revalidatePath("/beranda");

  return ok(true);
}
