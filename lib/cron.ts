import "server-only";

import { timingSafeEqual } from "node:crypto";

import { clientEnv, serverEnv } from "@/lib/config/env";
import { logger } from "@/lib/logger";

/**
 * Memeriksa bahwa permintaan ke `/api/cron/*` datang dari penjadwal Vercel.
 *
 * Vercel mengirim `Authorization: Bearer <CRON_SECRET>`. Tanpa
 * `CRON_SECRET` di lingkungan, SEMUA permintaan ditolak — endpoint cron yang
 * terbuka berarti siapa pun dapat memicu pelepasan dana (BR-02).
 * Perbandingan memakai `timingSafeEqual` agar panjang kecocokan tidak bocor
 * lewat waktu respons.
 */
export function isAuthorizedCronRequest(request: Request): boolean {
  const secret = serverEnv.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * Memanggil rute `/api/cron/*` milik sendiri dari kode server — dipakai
 * pemicu di latar (`after()`) untuk pekerjaan yang butuh service role,
 * mis. Saran Logistik saat pengantaran masuk `Diproses`. Tidak pernah
 * melempar; tanpa `CRON_SECRET` (pengembangan) panggilan dilewati dan cron
 * terjadwal yang mengambil alih.
 */
export async function callCronRoute(path: `/api/cron/${string}`): Promise<void> {
  const secret = serverEnv.CRON_SECRET;
  if (!secret) {
    logger.warn("cron: CRON_SECRET kosong, pemicu di latar dilewati", { path });
    return;
  }
  try {
    const response = await fetch(new URL(path, clientEnv.NEXT_PUBLIC_SITE_URL), {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    });
    if (!response.ok)
      logger.warn("cron: pemicu di latar gagal", { path, status: response.status });
  } catch (error) {
    logger.warn("cron: pemicu di latar tidak terhubung", {
      path,
      error: error instanceof Error ? error.name : "unknown",
    });
  }
}
