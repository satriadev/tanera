import { NextResponse } from "next/server";

import { ESCROW_AUTO_RELEASE_HOURS } from "@/lib/config/constants";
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
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc(
    "escrow_autorelease_due" as never,
    {
      p_hours: ESCROW_AUTO_RELEASE_HOURS,
    } as never,
  );
  if (error) {
    logger.error("cron.escrow-autorelease gagal", { code: error.code });
    return NextResponse.json({ error: "release_failed" }, { status: 500 });
  }

  const released = typeof data === "number" ? data : 0;
  logger.info("cron.escrow-autorelease selesai", { released });
  return NextResponse.json({ released });
}
