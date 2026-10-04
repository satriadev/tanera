import Link from "next/link";
import { History } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { AGREEMENT_STATE_LABELS } from "@/lib/copy";
import { cn } from "@/lib/utils";

import type { AgreementDocument } from "../types";

/**
 * Riwayat versi — DEAL-05. Terbaru di atas; setiap versi menyebut siapa yang
 * membuatnya dan apa yang berubah, supaya ACC ulang bukan tebak-tebakan.
 */
export function AgreementVersionHistory({
  document,
  selectedVersion,
}: {
  document: AgreementDocument;
  selectedVersion: number;
}) {
  const versions = [...document.versions].reverse();

  return (
    <section
      aria-labelledby="riwayat-versi"
      className="space-y-3 rounded-lg border border-border bg-surface p-4"
    >
      <h2 id="riwayat-versi" className="flex items-center gap-2 text-body-strong">
        <History className="size-4 text-muted-foreground" aria-hidden="true" />
        Riwayat versi
      </h2>

      <ol className="space-y-2">
        {versions.map((version) => {
          const selected = version.version === selectedVersion;
          return (
            <li key={version.id}>
              <Link
                href={`/transaksi/${document.transactionId}/kesepakatan?versi=${version.version}`}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "block rounded-md border p-3 transition-colors",
                  selected
                    ? "border-brand-200 bg-surface-brand"
                    : "border-border hover:border-border-strong hover:bg-surface-muted",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">Versi {version.version}</span>
                  <span className="text-caption text-muted-foreground">
                    {AGREEMENT_STATE_LABELS[version.state]}
                  </span>
                </span>
                <span className="mt-0.5 block text-caption text-muted-foreground">
                  oleh {version.createdByViewer ? "Anda" : version.createdByName} ·{" "}
                  <RelativeTime value={version.createdAt} className="text-caption" />
                </span>
                {version.changes.length > 0 ? (
                  <span className="mt-1 block text-caption">
                    {version.changes.slice(0, 2).join(" · ")}
                    {version.changes.length > 2
                      ? ` · +${version.changes.length - 2} lainnya`
                      : null}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
