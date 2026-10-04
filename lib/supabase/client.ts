import { createBrowserClient } from "@supabase/ssr";

import { clientEnv } from "@/lib/config/env";
import type { Database } from "@/types/database";

/** Klien Supabase untuk Client Component. Memakai anon key + RLS sesi pengguna. */
export function createClient() {
  return createBrowserClient<Database>(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
