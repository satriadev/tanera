import type { Metadata } from "next";

import { UpdatePasswordForm } from "@/features/auth";
import { requireUserPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Ubah kata sandi",
  robots: { index: false },
};

export default async function UbahPasswordPage() {
  await requireUserPage("/auth/ubah-password");

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Buat kata sandi baru</h1>
        <p className="text-sm text-muted-foreground">
          Pilih password yang kuat dan aman untuk akun Tanera Anda.
        </p>
      </div>
      <UpdatePasswordForm />
    </div>
  );
}
