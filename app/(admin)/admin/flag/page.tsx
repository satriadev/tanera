import type { Metadata } from "next";
import Link from "next/link";
import { ToggleRight } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert } from "@/components/ui/Alert";
import { FeatureFlagList } from "@/features/moderation";
import { listFeatureFlags } from "@/features/moderation/server/queries";

export const metadata: Metadata = {
  title: "Sakelar Fitur",
};

/**
 * Sakelar fitur (feature flag) — SPEC.md §4.5, §10.7. Hanya-baca sampai ada kebijakan tulis
 * untuk moderator; lihat `FeatureFlagList`.
 */
export default async function AdminFlagsPage() {
  const result = await listFeatureFlags();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Sakelar Fitur"
        description="Status fitur AI yang dapat dimatikan saat kuota free tier Gemini sering habis."
        action={
          <Link
            href="/admin/laporan"
            className="text-sm font-medium text-primary hover:underline"
          >
            Laporan konten
          </Link>
        }
      />

      <Alert tone="info" title="Diubah lewat SQL editor">
        Sakelar belum dapat diubah dari halaman ini. Ubah nilai <code>enabled</code> di
        tabel <code>feature_flags</code> lewat Supabase SQL Editor; perubahan berlaku
        tanpa deploy ulang.
      </Alert>

      {!result.ok ? (
        <ErrorState code={result.code} />
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={ToggleRight}
          title="Belum ada sakelar fitur"
          description="Sakelar dibuat oleh migrasi moderasi. Jalankan migrasi database terlebih dahulu."
        />
      ) : (
        <FeatureFlagList flags={result.data} />
      )}
    </div>
  );
}
