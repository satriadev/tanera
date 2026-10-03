"use server";

import { revalidatePath } from "next/cache";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { ok, err, type ActionResult } from "@/lib/result";
import { createReviewSchema } from "../schema";

/**
 * Mengirim ulasan untuk transaksi yang sudah selesai (BR-11).
 *
 * Lima tahap Server Action sesuai CLAUDE.md:
 * 1. Autentikasi
 * 2. Validasi input
 * 3. Otorisasi domain (cek pembeli, status transaksi, belum diulas, dalam 30 hari)
 * 4. Mutasi
 * 5. Invalidasi cache
 */
export async function submitReviewAction(
  input: unknown,
): Promise<ActionResult<{ reviewId: string }>> {
  try {
    // 1. Autentikasi
    const user = await requireVerifiedUser();

    // 2. Validasi
    const parsed = createReviewSchema.safeParse(input);
    if (!parsed.success) {
      return err("VALIDATION_FAILED", {
        ...Object.fromEntries(
          Object.entries(parsed.error.flatten().fieldErrors).map(([k, v]) => [
            k,
            v ?? [],
          ]),
        ),
      });
    }

    const { transactionId, honestyRating, qualityRating, body, aiAdviceHelpful } =
      parsed.data;
    const supabase = await createClient();

    // 3. Otorisasi domain
    // a) Cek transaksi: user harus buyer dan transaksi harus completed
    const { data: tx } = await supabase
      .from("transactions")
      .select("id, buyer_id, supplier_id, status, completed_at, type")
      .eq("id", transactionId)
      .maybeSingle();

    if (!tx) return err("NOT_FOUND");
    if (tx.buyer_id !== user.id) return err("FORBIDDEN");
    if (tx.status !== "completed") return err("REVIEW_TRANSACTION_NOT_COMPLETED");

    // b) Cek jendela 30 hari
    if (tx.completed_at) {
      const completedAt = new Date(tx.completed_at as string);
      const now = new Date();
      const diffDays = (now.getTime() - completedAt.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > 30) {
        return err("REVIEW_WINDOW_CLOSED");
      }
    }

    // c) Cek belum pernah diulas (unique per transaction_id)
    const { data: existingReview } = await supabase
      .from("reviews")
      .select("id")
      .eq("transaction_id", transactionId)
      .maybeSingle();

    if (existingReview) {
      return err("REVIEW_ALREADY_GIVEN");
    }

    // 4. Mutasi: insert review
    const { data: review, error: insertError } = await supabase
      .from("reviews")
      .insert({
        transaction_id: transactionId,
        reviewer_id: user.id,
        reviewee_id: tx.supplier_id,
        honesty_rating: honestyRating,
        quality_rating: qualityRating,
        body: body?.trim() || null,
        ai_advice_helpful: aiAdviceHelpful ?? null,
      })
      .select("id")
      .single();

    if (insertError || !review) {
      return err("UNKNOWN");
    }

    // 5. Invalidasi
    revalidatePath(`/transaksi/${transactionId}`);
    revalidatePath(`/transaksi/${transactionId}/ulasan`);

    return ok({ reviewId: review.id });
  } catch {
    return err("UNKNOWN");
  }
}
