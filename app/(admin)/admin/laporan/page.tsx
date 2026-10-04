import type { Metadata } from "next";
import Link from "next/link";
import { Flag } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  REPORT_STATUS_LABEL,
  ReportList,
  type ReportStatus,
} from "@/features/moderation";
import { listReports } from "@/features/moderation/server/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Laporan Konten",
};

const FILTERS: { value: ReportStatus | "all"; label: string }[] = [
  { value: "open", label: REPORT_STATUS_LABEL.open },
  { value: "actioned", label: REPORT_STATUS_LABEL.actioned },
  { value: "dismissed", label: REPORT_STATUS_LABEL.dismissed },
  { value: "all", label: "Semua" },
];

function parseStatus(value: string | string[] | undefined): ReportStatus | "all" {
  const match = FILTERS.find((f) => f.value === value);
  return match ? match.value : "open";
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const status = parseStatus((await searchParams).status);
  const result = await listReports(status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Laporan Konten"
        description="Laporan warga tentang listing, kiriman forum, komentar, dan pengguna."
        action={
          <Link
            href="/admin/flag"
            className="text-sm font-medium text-primary hover:underline"
          >
            Sakelar fitur
          </Link>
        }
      />

      <nav aria-label="Saring status laporan" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = filter.value === status;
          return (
            <Link
              key={filter.value}
              href={`/admin/laporan?status=${filter.value}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md border px-3 py-1.5 text-sm transition-colors",
                active
                  ? "border-primary bg-surface-brand font-semibold text-surface-brand-foreground"
                  : "border-border text-muted-foreground hover:bg-surface-muted hover:text-foreground",
              )}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {!result.ok ? (
        <ErrorState code={result.code} />
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={
            status === "open" ? "Tidak ada laporan yang menunggu" : "Tidak ada laporan"
          }
          description="Laporan baru dari warga akan muncul di sini."
        />
      ) : (
        <ReportList reports={result.data} />
      )}
    </div>
  );
}
