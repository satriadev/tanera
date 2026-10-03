import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ReviewEligibility, TransactionSummaryForReview } from "../review-types";

/**
 * Mengecek apakah user saat ini bisa mengulas transaksi (BR-11).
 * Mengembalikan eligibility lengkap beserta ringkasan transaksi.
 */
export async function getReviewEligibility(
  transactionId: string,
): Promise<ReviewEligibility> {
  const notEligible = (reason: ReviewEligibility["reason"]): ReviewEligibility => ({
    canReview: false,
    reason,
    transactionSummary: null,
  });

  try {
    const supabase = await createClient();
    const currentUser = await getCurrentUser();

    if (!currentUser) return notEligible("not_buyer");

    // Ambil transaksi + listing + supplier
    const { data: tx } = await supabase
      .from("transactions")
      .select(
        `
        id,
        type,
        buyer_id,
        supplier_id,
        status,
        completed_at,
        listings:listing_id (
          title
        ),
        supplier:profiles!transactions_supplier_id_fkey (
          id,
          username,
          full_name,
          avatar_url,
          trust_score
        )
      `,
      )
      .eq("id", transactionId)
      .maybeSingle();

    if (!tx) return notEligible("not_buyer");

    // Cek buyer
    if (tx.buyer_id !== currentUser.id) return notEligible("not_buyer");

    // Cek status completed
    if (tx.status !== "completed") return notEligible("not_completed");

    // Cek jendela 30 hari
    if (tx.completed_at) {
      const completedAt = new Date(tx.completed_at as string);
      const diffDays = (Date.now() - completedAt.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > 30) return notEligible("window_expired");
    }

    // Cek apakah sudah diulas
    const { data: existingReview } = await supabase
      .from("reviews")
      .select("id")
      .eq("transaction_id", transactionId)
      .maybeSingle();

    if (existingReview) return notEligible("already_reviewed");

    // Cek apakah pernah ada saran logistik AI
    const { count: adviceCount } = await supabase
      .from("logistics_advices")
      .select("id", { count: "exact", head: true })
      .eq("delivery_id", transactionId);

    // Normalise nested selects
    const rawTx = tx as unknown as {
      id: string;
      type: string;
      completed_at: string | null;
      listings: { title: string } | null;
      supplier: {
        id: string;
        username: string | null;
        full_name: string | null;
        avatar_url: string | null;
        trust_score: number | null;
      } | null;
    };

    const summary: TransactionSummaryForReview = {
      id: rawTx.id,
      type: rawTx.type as "sale" | "barter",
      listingTitle: rawTx.listings?.title ?? "Produk",
      supplier: {
        id: rawTx.supplier?.id ?? "",
        username: rawTx.supplier?.username ?? "warga",
        fullName: rawTx.supplier?.full_name ?? "Warga Tanera",
        avatarUrl: rawTx.supplier?.avatar_url ?? null,
        trustScore: rawTx.supplier?.trust_score ?? 60,
      },
      completedAt: rawTx.completed_at ?? new Date().toISOString(),
      hadAiLogisticsAdvice: (adviceCount ?? 0) > 0,
    };

    return {
      canReview: true,
      reason: "eligible",
      transactionSummary: summary,
    };
  } catch {
    return notEligible("not_buyer");
  }
}
