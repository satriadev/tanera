import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth";
import { redirectIfAuthenticated } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Lupa kata sandi",
  robots: { index: false },
};

export default async function LupaPasswordPage() {
  await redirectIfAuthenticated();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Atur ulang kata sandi</h1>
        <p className="text-sm text-muted-foreground">
          Masukkan email yang terdaftar. Kami akan mengirimkan tautan untuk membuat
          password baru.
        </p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
