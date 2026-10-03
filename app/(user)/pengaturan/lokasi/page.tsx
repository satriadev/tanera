import type { Metadata } from "next";

import { LocationForm, getOwnLocationSettings } from "@/features/profile";

export const metadata: Metadata = {
  title: "Pengaturan Lokasi & Privasi | Tanera",
  description:
    "Ubah titik koordinat, alamat lengkap, dan radius jelajah pasar lokal Anda.",
  robots: { index: false },
};

export default async function SettingsLocationPage() {
  const location = await getOwnLocationSettings();

  return <LocationForm location={location} />;
}
