import type { Metadata } from "next";

import { ProfileForm, getOwnProfile } from "@/features/profile";

export const metadata: Metadata = {
  title: "Pengaturan Profil | Tanera",
  description: "Ubah data profil, bio, nomor telepon, dan minat komoditas pangan Anda.",
  robots: { index: false },
};

export default async function SettingsProfilePage() {
  const profile = await getOwnProfile();

  return <ProfileForm profile={profile} />;
}
