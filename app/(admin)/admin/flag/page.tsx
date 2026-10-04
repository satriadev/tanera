import type { Metadata } from "next";
import Link from "next/link";
import { ToggleRight } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FeatureFlagList } from "@/features/moderation";
import { listFeatureFlags } from "@/features/moderation/server/queries";

export const metadata: Metadata = {
  title: "Sakelar Fitur",
};

/**
 * Sakelar fitur (feature flag) — SPEC.md §4.5, §10.7. Moderator menyalakan
 * atau mematikan fitur AI; perubahan berlaku tanpa deploy ulang.
 */
export default async function AdminFlagsPage() {
  const result = await listFeatureFlags();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Sakelar Fitur"
        description="Matikan fitur AI saat kuota free tier Gemini sering habis. Perubahan berlaku seketika."
        action={
          <Link
            href="/admin/laporan"
            className="text-sm font-medium text-primary hover:underline"
          >
            Laporan konten
          </Link>
        }
      />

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
