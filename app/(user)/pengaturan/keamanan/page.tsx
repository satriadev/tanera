import type { Metadata } from "next";

import { SecurityForm } from "@/features/profile";
import { requireUserPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Pengaturan Keamanan & Password | Tanera",
  description: "Ubah kata sandi akun dan lihat status autentikasi email Anda.",
  robots: { index: false },
};

export default async function SettingsSecurityPage() {
  const user = await requireUserPage("/pengaturan/keamanan");

  return <SecurityForm email={user.email} emailVerified={user.emailVerified} />;
}
