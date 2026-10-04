"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { REVIEW_WINDOW_DAYS } from "@/lib/config/constants";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import { createReviewSchema } from "../schema";

/**
 * Kirim ulasan — BR-11: hanya pembeli, hanya tentang penjual, satu per
 * transaksi, hanya untuk transaksi `completed`, dalam 30 hari, tidak dapat
 * diubah atau dihapus.
 */
export async function createReview(input: unknown): Promise<ActionResult> {
  const user = await requireOnboardedUser(); // 1

  const parsed = createReviewSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: tx } = await supabase
    .from("transactions")
    .select("id, type, status, supplier_id, buyer_id, completed_at")
    .eq("id", data.transactionId)
    .maybeSingle();
  if (!tx) return err("NOT_FOUND");

  // 3 — BR-11
  if (tx.buyer_id !== user.id || tx.type !== "sale") return err("FORBIDDEN");
  if (tx.status !== "completed" || !tx.completed_at)
    return err("REVIEW_TRANSACTION_NOT_COMPLETED");
  if (
    Date.now() - new Date(tx.completed_at).getTime() >
    REVIEW_WINDOW_DAYS * 86_400_000
  ) {
    return err("REVIEW_WINDOW_CLOSED");
  }

  // 4 — trigger `reviews_check_eligibility` menegakkan BR-11 sekali lagi;
  //     `reviews_trigger_recompute` menghitung ulang Trust Score penjual —
  //     aplikasi tidak menulis skor apa pun.
  const { error } = await supabase.from("reviews").insert({
    transaction_id: tx.id,
    reviewer_id: user.id,
    reviewee_id: tx.supplier_id,
    honesty_rating: data.honestyRating,
    quality_rating: data.qualityRating,
    body: data.body.length > 0 ? data.body : null,
    ai_advice_helpful: data.aiAdviceHelpful,
  });
  if (error) {
    return err(
      rpcErrorCode("reputation.createReview", error, { "23505": "REVIEW_ALREADY_GIVEN" }),
    );
  }

  revalidatePath(`/transaksi/${tx.id}`, "layout"); // 5
  revalidatePath("/transaksi");
  return ok();
}
