import "server-only";

import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

import { mockDb, type MockDb } from "./db";

/**
 * Pengguna yang masuk + database tiruannya — HAPUS bersama `lib/mock/`.
 *
 * BE: diganti `const supabase = await createClient()` di setiap kueri.
 * RLS kemudian yang membatasi baris ke pihak transaksi; pemeriksaan pihak
 * di kueri tetap dipertahankan sebagai lapis kedua.
 */
export async function viewerDb(): Promise<{ user: SessionUser; db: MockDb }> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED");
  return { user, db: dbFor(user) };
}

export function dbFor(user: SessionUser): MockDb {
  return mockDb({ id: user.id, fullName: user.fullName, username: user.username });
}
