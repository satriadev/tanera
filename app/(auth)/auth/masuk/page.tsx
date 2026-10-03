import type { Metadata } from "next";

import { LoginForm } from "@/features/auth";
import { redirectIfAuthenticated } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Masuk",
  robots: { index: false },
};

export default async function MasukPage() {
  await redirectIfAuthenticated();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Masuk ke Tanera</h1>
        <p className="text-sm text-muted-foreground">
          Lanjutkan jual-beli dan barter panen dengan tetangga Anda.
        </p>
      </div>
      <LoginForm />
    </div>
  );
}