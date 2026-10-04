import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { clientEnv } from "@/lib/config/env";
import type { Database } from "@/types/database";

/**
 * Klien Supabase untuk Server Component, Server Action, dan Route Handler.
 * Memakai anon key + RLS sesi pengguna yang dibaca dari cookie.
 *
 * Jangan menyimpan klien ini di variabel global — buat klien baru di dalam
 * setiap fungsi. Penting khususnya pada Fluid compute.
 *
 * Untuk operasi yang harus melewati RLS (cron & webhook), lihat `admin.ts`.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // `setAll` dipanggil dari Server Component. Dapat diabaikan
            // karena penyegaran sesi dilakukan di proxy.
          }
        },
      },
    },
  );
}
