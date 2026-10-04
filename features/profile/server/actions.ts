"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import { blockUserSchema, updateProfileSchema, updateLocationSchema } from "../schema";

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

/**
 * AUTH-10 — blokir pengguna lain. Dua arah: keduanya tidak dapat membuka
 * obrolan, memulai transaksi, atau mengirim pesan baru (ditegakkan trigger).
 */
export async function blockUser(input: unknown): Promise<ActionResult> {
  const user = await requireUser(); // 1

  const parsed = blockUserSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");
  const { userId } = parsed.data;

  if (userId === user.id) return err("FORBIDDEN"); // 3
  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return err("NOT_FOUND");

  const { error } = await supabase // 4
    .from("user_blocks")
    .upsert(
      { blocker_id: user.id, blocked_id: userId },
      { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true },
    );
  if (error) return err(rpcErrorCode("profile.blockUser", error));

  revalidatePath("/profil", "layout"); // 5
  revalidatePath("/pengaturan/keamanan");
  revalidatePath("/obrolan", "layout");
  return ok();
}

export async function unblockUser(input: unknown): Promise<ActionResult> {
  const user = await requireUser(); // 1

  const parsed = blockUserSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");

  // 3 — RLS hanya mengizinkan menghapus blokir milik sendiri.
  const supabase = await createClient();
  const { error } = await supabase // 4
    .from("user_blocks")
    .delete()
    .eq("blocker_id", user.id)
    .eq("blocked_id", parsed.data.userId);
  if (error) return err(rpcErrorCode("profile.unblockUser", error));

  revalidatePath("/profil", "layout"); // 5
  revalidatePath("/pengaturan/keamanan");
  revalidatePath("/obrolan", "layout");
  return ok();
}
