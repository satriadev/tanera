import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";

import { requireUserPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { PlantDoctorScanner } from "@/features/plant-doctor";

export const metadata: Metadata = {
  title: "Dokter Tanaman | Tanera",
  description:
    "Pindai tanaman Anda untuk mendeteksi gejala penyakit atau menilai kualitas hasil panen dengan AI Tanera.",
};

export default async function DokterTanamanPage() {
  const user = await requireUserPage("/dokter-tanaman");

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Dokter Tanaman"
        description="Ambil atau pilih foto tanaman untuk mendeteksi penyakit tanaman atau memeriksa kelayakan hasil panen."
        action={
          <Button asChild variant="secondary" size="sm" id="btn-view-history">
            <Link href="/dokter-tanaman/riwayat">
              <History className="size-4" aria-hidden="true" />
              Riwayat
            </Link>
          </Button>
        }
      />

      <div className="mx-auto max-w-xl rounded-lg border border-border bg-surface p-4 sm:p-6">
        <PlantDoctorScanner userId={user.id} />
      </div>
    </div>
  );
}
