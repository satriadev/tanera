import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ScanLine } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ListSkeleton } from "@/components/shared/Skeletons";
import { listMyDiagnoses } from "@/features/plant-doctor/server/queries";
import { DiagnosisHistoryCard } from "@/features/plant-doctor";
import { requireUserPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Riwayat Dokter Tanaman | Tanera",
  description:
    "Daftar riwayat pemeriksaan penyakit tanaman dan kualitas panen Anda di Tanera.",
};

async function HistoryList({ userId }: { userId: string }) {
  let items;
  try {
    items = await listMyDiagnoses(userId);
  } catch {
    return <ErrorState title="Gagal memuat riwayat" code="UNKNOWN" />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ScanLine}
        title="Belum ada riwayat pemeriksaan"
        description="Foto tanaman Anda untuk mendeteksi penyakit atau memeriksa kelayakan hasil panen."
        action={{
          label: "Pindai Sekarang",
          href: "/dokter-tanaman",
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <DiagnosisHistoryCard key={item.id} diagnosis={item} />
      ))}
    </div>
  );
}

export default async function DokterTanamanRiwayatPage() {
  const user = await requireUserPage("/dokter-tanaman/riwayat");

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Riwayat Pemeriksaan"
        description="Daftar pemeriksaan penyakit tanaman dan penilaian kualitas hasil panen Anda."
        action={
          <Button asChild size="sm" id="btn-new-scan">
            <Link href="/dokter-tanaman">
              <Plus className="size-4" aria-hidden="true" />
              Pindai Baru
            </Link>
          </Button>
        }
      />

      <Suspense fallback={<ListSkeleton count={4} />}>
        <HistoryList userId={user.id} />
      </Suspense>
    </div>
  );
}
