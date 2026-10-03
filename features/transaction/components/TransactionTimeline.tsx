import { History } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { TRANSACTION_STATUS_LABELS } from "@/lib/copy";

import type { TransactionEvent } from "../types";

/**
 * Jejak peristiwa — dibaca dari `transaction_events` yang hanya-tambah.
 * Terbaru di atas. Pelaku `null` adalah sistem (webhook, cron, otomatis).
 */
export function TransactionTimeline({ events }: { events: TransactionEvent[] }) {
  const ordered = [...events].reverse();

  return (
    <section
      aria-labelledby="jejak"
      className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="jejak" className="flex items-center gap-2 text-body-strong">
        <History className="size-4 text-muted-foreground" aria-hidden="true" />
        Jejak peristiwa
      </h2>

      {ordered.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada peristiwa tercatat.</p>
      ) : (
        <ol className="space-y-3 border-l border-border pl-4">
          {ordered.map((event) => (
            <li key={event.id} className="relative space-y-0.5">
              <span
                className="absolute -left-5 top-1.5 size-2 rounded-full bg-border-strong"
                aria-hidden="true"
              />
              <p className="text-sm">
                <span className="font-medium">{eventTitle(event)}</span>
                <span className="text-muted-foreground">
                  {" · "}
                  {event.actorIsViewer ? "Anda" : (event.actorName ?? "Sistem")}
                </span>
              </p>
              {event.note ? (
                <p className="text-sm text-muted-foreground">{event.note}</p>
              ) : null}
              <RelativeTime value={event.createdAt} variant="smart" />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function eventTitle(event: TransactionEvent): string {
  if (event.fromStatus === null) return "Transaksi dimulai";
  if (
    event.fromStatus === "agreement_pending" &&
    event.toStatus === "agreement_pending"
  ) {
    return "Kesepakatan direvisi";
  }
  return `Menjadi ${TRANSACTION_STATUS_LABELS[event.toStatus]}`;
}
