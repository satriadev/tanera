import type { Metadata } from "next";

import { AppShell } from "@/components/layout/AppShell";
import { requireRolePage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  robots: { index: false },
};

/**
 * Kerangka moderasi — SPEC.md §4.5.
 *
 * `requireRolePage` memberi 404, bukan 403: keberadaan rute moderasi tidak
 * diungkap kepada pengguna biasa (§4.10).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRolePage("moderator");

  return <AppShell user={user}>{children}</AppShell>;
}
