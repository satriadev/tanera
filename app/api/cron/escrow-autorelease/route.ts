import { NextResponse } from "next/server";

import {
  ESCROW_AUTO_RELEASE_HOURS,
  ESCROW_AUTO_RELEASE_WARNING_HOURS,
} from "@/lib/config/constants";
import { isAuthorizedCronRequest } from "@/lib/cron";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Pelepasan dana otomatis — DEAL-08, BR-02.
 *
 * Satu dari dua jalur yang boleh melepas dana (yang lain: konfirmasi
 * penerimaan oleh pembeli). Seluruh logikanya di `escrow_autorelease_due()`
 * (hanya service role): transaksi `held` yang semua pengantarannya sudah
 * `arrived` lebih dari 72 jam tanpa konfirmasi diselesaikan, stok dikurangi,
 * dana dilepas, Trust Score dihitung ulang.
 *
 * Sebelumnya, penerima yang barangnya sudah tiba > 48 jam diperingatkan
 * sekali (`escrow_autorelease_warnings`). Jendela 48–72 jam selebar 24 jam,
 * jadi cron harian pun mengenai setiap transaksi tepat sekali.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: warned, error: warnError } = await supabase.rpc(
    "escrow_autorelease_warnings",
    {
      p_warn_hours: ESCROW_AUTO_RELEASE_WARNING_HOURS,
      p_release_hours: ESCROW_AUTO_RELEASE_HOURS,
    },
  );
  // Peringatan gagal tidak boleh menahan pelepasan otomatis (DEAL-08).
  if (warnError)
    logger.error("cron.escrow-autorelease: peringatan gagal", { code: warnError.code });

  const { data, error } = await supabase.rpc("escrow_autorelease_due", {
    p_hours: ESCROW_AUTO_RELEASE_HOURS,
  });
  if (error) {
    logger.error("cron.escrow-autorelease gagal", { code: error.code });
    return NextResponse.json({ error: "release_failed" }, { status: 500 });
  }

  const released = typeof data === "number" ? data : 0;
  const warnings = typeof warned === "number" ? warned : 0;
  logger.info("cron.escrow-autorelease selesai", { released, warnings });
  return NextResponse.json({ released, warnings });
}
