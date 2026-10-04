import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CircleCheck, CircleDot, CircleSlash, ExternalLink } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { Badge } from "@/components/ui/Badge";

import { REPORT_STATUS_LABEL, REPORT_TARGET_LABEL } from "../constants";
import type { ReportStatus, ReportView } from "../types";
import { ResolveReportDialog } from "./ResolveReportDialog";

/**
 * Daftar laporan untuk moderator. Status ditandai warna + teks + ikon.
 * Laporan yang sudah ditutup menampilkan siapa, kapan, dan alasannya.
 */

const STATUS_META: Record<
  ReportStatus,
  { tone: "warning" | "success" | "default"; icon: LucideIcon }
> = {
  open: { tone: "warning", icon: CircleDot },
  actioned: { tone: "success", icon: CircleCheck },
  dismissed: { tone: "default", icon: CircleSlash },
};

export function ReportList({ reports }: { reports: ReportView[] }) {
  return (
    <ul className="space-y-3">
      {reports.map((report) => {
        const meta = STATUS_META[report.status];
        const Icon = meta.icon;
        return (
          <li
            key={report.id}
            className="space-y-3 rounded-lg border border-border bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={meta.tone}>
                  <Icon aria-hidden="true" />
                  {REPORT_STATUS_LABEL[report.status]}
                </Badge>
                <span className="font-medium">
                  {REPORT_TARGET_LABEL[report.targetType]}
                </span>
                <span className="text-muted-foreground">
                  dilaporkan {report.reporterName},{" "}
                  <RelativeTime value={report.createdAt} className="text-sm" />
                </span>
              </p>
              {report.targetHref ? (
                <Link
                  href={report.targetHref}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  Lihat konten
                  <ExternalLink className="size-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            <p className="text-body">{report.reason}</p>

            {report.status === "open" ? (
              <ResolveReportDialog reportId={report.id} />
            ) : (
              <p className="rounded-md bg-surface-muted p-3 text-sm text-muted-foreground">
                {REPORT_STATUS_LABEL[report.status]} oleh{" "}
                {report.handlerName ?? "moderator"}
                {report.handledAt ? (
                  <>
                    {", "}
                    <RelativeTime value={report.handledAt} className="text-sm" />
                  </>
                ) : null}
                {report.note ? `. ${report.note}` : null}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
