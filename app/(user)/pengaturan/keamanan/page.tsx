import type { Metadata } from "next";

import { requireVerifiedUser } from "@/lib/auth/guards";
import { SecurityForm } from "@/features/profile";

export const metadata: Metadata = {
  title: "Pengaturan Keamanan & Password | Tanera",
  description: "Ubah kata sandi akun dan lihat status autentikasi email Anda.",
  robots: { index: false },
};

export default async function SettingsSecurityPage() {
  const user = await requireVerifiedUser();

  return <SecurityForm email={user.email} emailVerified={user.emailVerified} />;
}
