import { NextResponse } from "next/server";

import { isAuthorizedCronRequest } from "@/lib/cron";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Hitung ulang Trust Score semua pengguna — jaring pengaman harian
 * (SPEC.md §9.6). Perhitungan normal sudah terjadi seketika lewat fungsi
 * domain; cron ini menangkap skor yang terlewat, mis. setelah ambang
 * lencana di `badges.criteria` diubah.
 *
 * Tidak menghitung apa pun di aplikasi: seluruh rumus ada di
 * `recompute_trust_score()` (hanya dapat dipanggil service role).
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PAGE_SIZE = 500;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  let processed = 0;
  let failed = 0;

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      logger.error("cron.trust-score-recompute: gagal membaca profil", {
        code: error.code,
      });
      return NextResponse.json({ error: "read_failed", processed }, { status: 500 });
    }

    for (const { id } of data) {
      const { error: rpcError } = await supabase.rpc("recompute_trust_score", {
        p_user_id: id,
      });
      if (rpcError) {
        failed += 1;
        logger.warn("cron.trust-score-recompute: satu profil gagal", {
          code: rpcError.code,
        });
      } else {
        processed += 1;
      }
    }

    if (data.length < PAGE_SIZE) break;
  }

  logger.info("cron.trust-score-recompute selesai", { processed, failed });
  return NextResponse.json({ processed, failed });
}
