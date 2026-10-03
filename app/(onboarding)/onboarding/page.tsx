import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { requireVerifiedPage } from "@/lib/auth/guards";
import { isOnboarded } from "@/lib/auth/session";
import { OnboardingWizard } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Lengkapi Profil Onboarding | Tanera",
  description:
    "Lengkapi profil Anda untuk mulai terhubung dan bertransaksi di ekosistem pangan lokal Tanera.",
  robots: { index: false },
};

export default async function OnboardingPage() {
  const user = await requireVerifiedPage("/onboarding");

  // Jika pengguna sudah menyelesaikan onboarding, arahkan ke beranda
  if (isOnboarded(user)) {
    redirect("/beranda");
  }

  return (
    <OnboardingWizard
      initialFullName={user.fullName ?? ""}
      initialUsername={user.username ?? ""}
    />
  );
}
