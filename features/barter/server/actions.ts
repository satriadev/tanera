"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { serverEnv } from "@/lib/config/env";
import { serviceFee } from "@/lib/money";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import { barterSelectionSchema, submitBarterOfferSchema } from "../schema";
import type { ArbiterResult } from "../types";
import {
  assess,
  explainWithAi,
  loadBarterContext,
  recommendationCandidates,
  resolveSelection,
} from "./arbiter";

/**
 * Server Action barter — MKT-09 sampai MKT-12.
 */

/**
 * Penilaian panel arbiter, dipanggil komposer setiap pilihan berubah
 * (debounce 400 ms di klien). Hanya membaca — tidak menyimpan apa pun.
 * AI yang gagal (atau rate limit habis) hanya membuat `ai: null`.
 */
export async function assessBarterOffer(
  input: unknown,
): Promise<ActionResult<ArbiterResult>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = barterSelectionSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }

  const context = await loadBarterContext(user.id, parsed.data.listingId);
  if (!context) return err("LISTING_NOT_ACTIVE");
  const resolved = resolveSelection(context, user.id, parsed.data); // 3
  if (!resolved.ok) return err(resolved.code);

  const assessment = assess(resolved.data, null);
  return ok({
    assessment,
    ai: await explainWithAi(user.id, resolved.data, parsed.data, assessment),
  });
}

/**
 * Mengirim penawaran: `submit_barter_offer()` membuat transaksi barter
 * `negotiating`, baris `barter_offers` + `barter_offer_items` (dengan kolom
 * `*_snapshot`), ruang negosiasi, pesan sistem, dan notifikasi dalam satu
 * transaksi database. Fungsi itu menghitung ulang nilai kedua sisi, selisih,
 * dan putusan — angka dari sini hanya dicocokkan.
 */
export async function submitBarterOffer(
  input: unknown,
): Promise<ActionResult<{ threadId: string; transactionId: string }>> {
  const user = await requireOnboardedUser(); // 1

  const parsed = submitBarterOfferSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const data = parsed.data;

  const context = await loadBarterContext(user.id, data.listingId);
  if (!context) return err("LISTING_NOT_ACTIVE");
  const resolved = resolveSelection(context, user.id, data); // 3 — BR-03, BR-04
  if (!resolved.ok) return err(resolved.code);

  const assessment = assess(resolved.data, data.balance);
  // BR-05: tidak seimbang tetap boleh, tetapi peringatannya wajib sudah tampil.
  if (assessment.verdict === "unbalanced" && !data.warningAcknowledged) {
    return err("VALIDATION_FAILED", {
      warningAcknowledged: ["Konfirmasi peringatan tidak seimbang terlebih dahulu"],
    });
  }

  // Rekomendasi yang disimpan berasal dari aturan kode (kandidat pertama),
  // bukan panggilan AI kedua: penjelasan AI sudah tampil di panel.
  const [recommendation] = recommendationCandidates(
    resolved.data,
    data,
    assess(resolved.data, null),
  );
  const balanceAmount = data.balance?.amount ?? 0;

  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc(
    "submit_barter_offer" as never,
    {
      // 4
      p_listing_id: data.listingId,
      p_requested_quantity: data.requestedQuantity,
      p_items: data.items.map((item) => ({
        inventory_item_id: item.inventoryItemId,
        quantity: item.quantity,
      })),
      p_requested_value_total: assessment.requestedTotal,
      p_offered_value_total: assessment.offeredTotal,
      p_recommendation_kind: recommendation?.kind ?? "none",
      p_recommendation: recommendation ?? null,
      p_balance_amount: balanceAmount,
      p_balance_payer: data.balance?.payer ?? null,
      p_service_fee:
        balanceAmount > 0
          ? serviceFee(balanceAmount, serverEnv.PLATFORM_SERVICE_FEE_PERCENT)
          : 0,
      p_warning_acknowledged: data.warningAcknowledged,
      p_arbiter_model: "rules",
      p_message: data.message || null,
    } as never,
  );
  const row = (rows as { transaction_id: string; thread_id: string }[] | null)?.[0];
  if (error || !row) {
    return err(
      rpcErrorCode("barter.submitOffer", error, {
        P0002: "LISTING_NOT_ACTIVE",
      }),
    );
  }

  revalidatePath("/obrolan"); // 5
  revalidatePath("/transaksi");
  return ok({ threadId: row.thread_id, transactionId: row.transaction_id });
}
