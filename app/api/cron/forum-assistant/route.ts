import { NextResponse } from "next/server";

import {
  answerForumPost,
  listForumAssistantCandidates,
} from "@/features/forum/server/queries";
import { isFeatureEnabled } from "@/lib/ai/call";
import { env } from "@/lib/config/env";
import { isAuthorizedCronRequest } from "@/lib/cron";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Forum Assistant — FRM-04 (SPEC.md §9.7). Menjawab kiriman `Tanya Masalah`
 * yang 30 menit tanpa komentar warga. Batas biaya: maks 10 kiriman per
 * jalan dan 3 upaya per kiriman (`ai_attempts`).
 *
 * Tanpa `GEMINI_API_KEY` tidak menulis apa pun — jawaban tiruan berlabel AI
 * di forum publik akan menyesatkan warga.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!env.server.GEMINI_API_KEY) {
    return NextResponse.json({ skipped: "no_api_key" });
  }

  const supabase = createAdminClient();
  // Dicek di sini, bukan hanya di `callAi`: tiap kiriman mengklaim satu dari
  // tiga upaya sebelum AI dipanggil, dan flag mati tidak boleh menghabiskannya.
  if (!(await isFeatureEnabled("forum-assistant", supabase))) {
    return NextResponse.json({ skipped: "feature_disabled" });
  }
  const ids = await listForumAssistantCandidates(supabase);
  const counts = { answered: 0, skipped: 0, failed: 0 };
  for (const id of ids) {
    counts[await answerForumPost(supabase, id)] += 1;
  }

  logger.info("cron.forum-assistant selesai", counts);
  return NextResponse.json(counts);
}
