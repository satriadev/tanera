import type { Metadata } from "next";
import { Compass, Sprout } from "lucide-react";

import { PageHeader, Section } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { requireVerifiedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Beranda",
  robots: { index: false },
};

/**
 * Beranda masih kerangka.
 *
 * Isi lengkapnya (cuaca singkat, transaksi perlu tindakan, panen terdekat,
 * sinyal hama sekitar, Weekly Hits, ringkasan reputasi) ada di SPEC.md §4.9
 * dan butuh tabel database — dikerjakan setelah migrasi pertama.
 *
 * Sampai itu, halaman ini menampilkan keadaan kosong yang jujur, bukan data
 * contoh yang terlihat nyata.
 */
export default async function HomePage() {
  const user = await requireVerifiedPage();
  const greetingName = user.fullName ?? "Warga";

  return (
    <div className="space-y-8 lg:space-y-10">
      <PageHeader
        title={`Selamat datang, ${greetingName}`}
        description="Belum ada aktivitas. Mulai dengan mengunggah panen, atau lihat apa yang ada di sekitar Anda."
      />

      <Section title="Mulai dari sini">
        <div className="grid gap-3 md:grid-cols-2">
          <EmptyState
            icon={Sprout}
            title="Unggah panen pertamamu"
            description="Foto hasil panen, tentukan apakah dijual, dibarter, atau keduanya."
            action={{ label: "Tambah panen", href: "/panen/baru" }}
          />
          <EmptyState
            icon={Compass}
            title="Jelajahi tetangga sekitar"
            description="Lihat panen warga dalam radius jelajah Anda, terdekat lebih dulu."
            action={{ label: "Buka katalog", href: "/jelajah" }}
          />
        </div>
      </Section>
    </div>
  );
}
