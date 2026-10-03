"use server";

import { revalidatePath } from "next/cache";
import { onboardingSchema } from "../schema";

export type ActionResult<T> = 
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export async function completeOnboarding(input: unknown): Promise<ActionResult<boolean>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { 
      ok: false, 
      error: "VALIDATION_FAILED", 
      fieldErrors: parsed.error.flatten().fieldErrors 
    };
  }

  // TODO: Integrasi dengan Supabase untuk update tabel profiles
  // dan memanggil RPC set_private_location.
  
  revalidatePath("/");
  return { ok: true, data: true };
}
