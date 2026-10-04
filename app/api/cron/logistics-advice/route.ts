import { NextResponse } from "next/server";
import { z } from "zod";

import {
  generateLogisticsAdvice,
  listDeliveriesNeedingAdvice,
} from "@/features/delivery/server/queries";
import { isAuthorizedCronRequest } from "@/lib/cron";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Saran Logistik AI — LOG-04 sampai LOG-07 (SPEC.md §9.4, §10.4).
 *
 * Dua pemanggil, satu otorisasi (`Bearer CRON_SECRET`):
 *   · `?deliveryId=<uuid>` — dipicu di latar oleh `advanceDelivery` saat
 *     pengantaran masuk `Diproses`
 *   · tanpa parameter — penjadwal Vercel, jaring pengaman untuk pengantaran
 *     yang belum punya saran (pemicu di latar gagal atau terlewat)
 *
 * Seluruh logika di `generateLogisticsAdvice`; rute ini hanya menyediakan
 * klien service role.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const param = new URL(request.url).searchParams.get("deliveryId");
  if (param !== null && !z.uuid().safeParse(param).success) {
    return NextResponse.json({ error: "invalid_delivery_id" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const ids = param ? [param] : await listDeliveriesNeedingAdvice(supabase);

  const counts = { created: 0, skipped: 0, failed: 0 };
  for (const id of ids) {
    counts[await generateLogisticsAdvice(supabase, id)] += 1;
  }

  logger.info("cron.logistics-advice selesai", counts);
  return NextResponse.json(counts);
}
