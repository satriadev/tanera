import type { Metadata } from "next";

import { BlockedUsersList, SecurityForm, listBlockedUsers } from "@/features/profile";
import { requireUserPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Pengaturan Keamanan & Password",
  description:
    "Ubah kata sandi akun, lihat status email, dan kelola pengguna yang diblokir.",
  robots: { index: false },
};

export default async function SettingsSecurityPage() {
  const user = await requireUserPage("/pengaturan/keamanan");

  const blocked = await listBlockedUsers();

  return (
    <div className="space-y-6">
      <SecurityForm email={user.email} emailVerified={user.emailVerified} />
      <BlockedUsersList users={blocked} />
    </div>
  );
}
