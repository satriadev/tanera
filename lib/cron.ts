import "server-only";

import { timingSafeEqual } from "node:crypto";

import { serverEnv } from "@/lib/config/env";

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
