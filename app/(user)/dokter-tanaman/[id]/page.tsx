import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { getDiagnosisDetail } from "@/features/plant-doctor/server/queries";
import { DiagnosisResultCard } from "@/features/plant-doctor";
import { requireUserPage } from "@/lib/auth/guards";
import { formatDate } from "@/lib/date";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Hasil Pemeriksaan | Dokter Tanaman Tanera",
    description:
      "Detail hasil diagnosis penyakit tanaman atau penilaian kualitas panen dari AI Tanera.",
  };
}

export default async function DokterTanamanDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const user = await requireUserPage(`/dokter-tanaman/${id}`);

  const diagnosis = await getDiagnosisDetail(id, user.id);
  if (!diagnosis) {
    notFound();
  }

  const pageTitle = diagnosis.conditionName
    ? diagnosis.conditionName
    : diagnosis.mode === "harvest_quality"
      ? "Penilaian Kualitas Panen"
      : "Hasil Pemeriksaan Tanaman";

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" id="btn-back">
          <Link href="/dokter-tanaman/riwayat">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Riwayat
          </Link>
        </Button>
        <Button asChild variant="secondary" size="sm" id="btn-new-scan-top">
          <Link href="/dokter-tanaman">Pemeriksaan Baru</Link>
        </Button>
      </div>

      <PageHeader
        title={pageTitle}
        description={`Pemeriksaan dilakukan pada ${formatDate(diagnosis.createdAt)}.`}
      />

      <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <DiagnosisResultCard diagnosis={diagnosis} signedImageUrl={diagnosis.imageUrl} />
      </div>
    </div>
  );
}
