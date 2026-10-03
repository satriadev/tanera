import type { Metadata } from "next";

import { SignUpForm } from "@/features/auth";
import { redirectIfAuthenticated } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Daftar",
  robots: { index: false },
};

export default async function DaftarPage() {
  await redirectIfAuthenticated();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Buat akun Tanera</h1>
        <p className="text-sm text-muted-foreground">
          Satu akun untuk menjual, membarter, dan membeli panen tetangga.
        </p>
      </div>
      <SignUpForm />
    </div>
  );
}