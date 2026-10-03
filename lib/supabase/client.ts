import { createBrowserClient } from "@supabase/ssr";

import { clientEnv } from "@/lib/config/env";

/** Klien Supabase untuk Client Component. Memakai anon key + RLS sesi pengguna. */
export function createClient() {
  return createBrowserClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
