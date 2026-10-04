import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { clientEnv, serverEnv } from "@/lib/config/env";
import type { Database } from "@/types/database";

/**
 * Klien service role — MELEWATI RLS SEPENUHNYA.
 *
 * Hanya boleh dipakai `app/api/cron/*` dan `app/api/webhooks/*` (CLAUDE.md,
 * SPEC.md §6.7). Setiap pemakaian di luar itu adalah bug keamanan: satu
 * kueri yang lupa memfilter pemilik akan membaca data semua pengguna.
 *
 * Tanpa sesi dan tanpa cookie; dibuat baru setiap pemanggilan.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
