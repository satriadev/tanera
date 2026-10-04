import Link from "next/link";

import { Alert } from "@/components/ui/Alert";

import type { OutbreakSignal } from "../server/queries";

/**
 * FRM-09 — panel beranda `Sedang terjadi di sekitarmu`. Hanya dirender bila
 * ada sinyal; nada `warning` karena isinya ajakan waspada, bukan kepastian.
 */
export function OutbreakSignals({ signals }: { signals: OutbreakSignal[] }) {
  return (
    <ul className="space-y-3">
      {signals.map((signal) => (
        <li key={signal.latestPostId}>
          <Alert
            tone="warning"
            title={`${signal.postCount} pertanyaan tentang ${signal.categoryName} dalam 7 hari terakhir`}
          >
            <p className="text-sm text-muted-foreground">
              Terbaru:{" "}
              <Link
                href={`/forum/${signal.latestPostId}`}
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                {signal.latestTitle}
              </Link>
            </p>
          </Alert>
        </li>
      ))}
    </ul>
  );
}
