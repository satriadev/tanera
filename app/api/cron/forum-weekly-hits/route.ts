import { NextResponse } from "next/server";

import { isAuthorizedCronRequest } from "@/lib/cron";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Menyegarkan materialized view `forum_weekly_hits` — FRM-07.
 * SPEC menargetkan tiap 15 menit; pada paket Vercel Hobby cron hanya harian.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("refresh_forum_weekly_hits");
  if (error) {
    logger.error("cron.forum-weekly-hits gagal", { code: error.code });
    return NextResponse.json({ error: "refresh_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
