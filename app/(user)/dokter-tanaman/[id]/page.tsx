import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireUserPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/server";
import { getDiagnosisDetail } from "@/features/plant-doctor/server/queries";
import { DiagnosisResultCard } from "@/features/plant-doctor";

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

  // Ambil signed URL untuk gambar (gambar bucket privat, tidak pernah publik)
  let signedImageUrl: string | null = null;
  if (diagnosis.imagePath && !diagnosis.imagePath.startsWith("mock/")) {
    try {
      const supabase = await createClient();
      const { data: signedData } = await supabase.storage
        .from("plant-scans")
        .createSignedUrl(diagnosis.imagePath, 3600);
      signedImageUrl = signedData?.signedUrl ?? null;
    } catch {
      signedImageUrl = null;
    }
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
        description={`Pemeriksaan dilakukan pada ${new Date(diagnosis.createdAt).toLocaleDateString("id-ID", { dateStyle: "long" })}.`}
      />

      <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <DiagnosisResultCard diagnosis={diagnosis} signedImageUrl={signedImageUrl} />
      </div>
    </div>
  );
}
