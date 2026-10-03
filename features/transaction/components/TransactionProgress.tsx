import { StatusSteps } from "@/components/shared/StatusSteps";

import type { TransactionDetail } from "../types";

/**
 * Tracking bar tingkat transaksi: Negosiasi → Kesepakatan → (Pembayaran) →
 * Pengantaran → Selesai. Tahap pengantaran yang rinci (LOG-01) ada di
 * halaman pengantaran.
 */
export function TransactionProgress({ transaction }: { transaction: TransactionDetail }) {
  const cancelled = transaction.status === "cancelled";

  return (
    <section
      aria-labelledby="progres-transaksi"
      className="rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="progres-transaksi" className="sr-only">
        Tahap transaksi
      </h2>
      <StatusSteps
        steps={transaction.stages.map((stage) => ({
          key: stage.key,
          label: stage.label,
          reachedAt: stage.reachedAt,
        }))}
        currentIndex={transaction.currentStageIndex}
        failedIndex={cancelled ? transaction.currentStageIndex : null}
        failedLabel="Dibatalkan di tahap ini"
      />
    </section>
  );
}
