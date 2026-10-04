"use server";

import { callAi } from "@/lib/ai/call";
import { buildListingQualityPrompt } from "@/lib/ai/prompts/listingQuality";
import { listingQualitySchema, type ListingQualityOutput } from "@/lib/ai/schemas";
import { checkRateLimit } from "@/lib/ai/usage";
import { requireOnboardedUser } from "@/lib/auth/guards";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { STORAGE_BUCKETS } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

import { checkListingPhotoSchema } from "../schema";

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * MKT-15 — saran AI untuk foto & deskripsi listing (SPEC.md §10.6, P2).
 *
 * Opsional dan non-blokir: gagal apa pun hanya membuat panel saran tidak
 * muncul; menyimpan listing tidak pernah bergantung pada aksi ini. Hasilnya
 * saran — deskripsi hanya terisi bila supplier menekan `Pakai Deskripsi`.
 *
 * Urutan endpoint AI: autentikasi → rate limit → validasi → panggil →
 * validasi keluaran → catat `ai_usage_logs` (di `callAi`).
 */
export async function checkListingPhoto(
  input: unknown,
): Promise<ActionResult<ListingQualityOutput>> {
  const user = await requireOnboardedUser(); // 1

  const quota = await checkRateLimit("listing-quality", { userId: user.id }); // 2
  if (!quota.allowed) return err("RATE_LIMITED");

  const parsed = checkListingPhotoSchema.safeParse(input); // 3
  if (!parsed.success) return err("VALIDATION_FAILED");
  const { imagePath, title, categoryId, description } = parsed.data;
  // Hanya foto unggahan sendiri (`<user_id>/…` di bucket listing-images).
  if (!imagePath.startsWith(`${user.id}/`) || imagePath.includes("..")) {
    return err("FORBIDDEN");
  }

  const supabase = await createClient();
  const [{ data: file }, { data: category }] = await Promise.all([
    supabase.storage.from(STORAGE_BUCKETS.listingImages).download(imagePath),
    categoryId
      ? supabase.from("categories").select("name").eq("id", categoryId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!file) return err("NOT_FOUND");

  const ext = imagePath.split(".").pop()?.toLowerCase() ?? "jpeg";
  const result = await callAi({
    // 4–6
    feature: "listing-quality",
    userId: user.id,
    prompt: buildListingQualityPrompt({
      title,
      categoryName: category?.name ?? null,
      description,
    }),
    images: [
      {
        mimeType: MIME[ext] ?? "image/jpeg",
        data: new Uint8Array(await file.arrayBuffer()),
      },
    ],
    schema: listingQualitySchema,
    timeoutMs: 15_000,
    temperature: 0.2,
  });
  if (!result.ok) {
    logger.warn("listing.checkPhoto gagal", { code: result.code });
    return err("UNKNOWN");
  }
  return ok(result.data);
}
