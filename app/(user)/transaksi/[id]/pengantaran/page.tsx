import type { Metadata } from "next";
import { Truck } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Alert } from "@/components/ui/Alert";
import {
  DeliveryCard,
  LogisticsAdvicePopup,
  getDeliveryOverview,
} from "@/features/delivery";
import { TransactionHeader, getTransactionDetail } from "@/features/transaction";
import { formatDateTime } from "@/lib/date";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Pengantaran",
  robots: { index: false },
};

/**
 * Logistik satu transaksi — LOG-01 sampai LOG-09.
 *
 * Pengirim memajukan tahap dan menerima Saran Logistik AI; penerima melihat
 * posisi barang dan menekan Konfirmasi Penerimaan. Barter menampilkan dua
 * arah, arah milik pengguna lebih dulu.
 */
export default async function DeliveryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOnboardedPage();
  const { id } = await params;
  const [transaction, overview] = await Promise.all([
    getTransactionDetail(id),
    getDeliveryOverview(id),
  ]);

  const isBarter = overview.type === "barter";
  // Satu tombol primer per tampilan: konfirmasi penerimaan didahulukan.
  const hasConfirm = overview.deliveries.some((d) => d.canConfirm);
  const reviewHref =
    transaction.viewerRole === "buyer" && transaction.type === "sale"
      ? `/transaksi/${id}/ulasan`
      : null;
  const unseenAdvice = overview.deliveries.find(
    (d) => d.viewerIsSender && d.status === "preparing" && d.advice && !d.advice.shown,
  )?.advice;

  return (
    <div className="space-y-6">
      <TransactionHeader
        transaction={transaction}
        title="Pengantaran"
        backHref={`/transaksi/${id}`}
        backLabel="Kembali ke transaksi"
      />

      {overview.deliveries.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="Pengantaran belum dijadwalkan"
          description="Jadwal dan tahap pengantaran dibuat setelah dokumen kesepakatan disetujui kedua pihak."
          action={{ label: "Lihat Kesepakatan", href: `/transaksi/${id}/kesepakatan` }}
        />
      ) : (
        <>
          {overview.autoReleaseAt ? (
            <Alert tone="info" title="Hitung mundur pelepasan dana berjalan">
              Bila penerimaan tidak dikonfirmasi, dana diteruskan otomatis{" "}
              {formatDateTime(overview.autoReleaseAt)}.
            </Alert>
          ) : null}

          <div className="space-y-4">
            {overview.deliveries.map((delivery) => (
              <DeliveryCard
                key={delivery.id}
                delivery={delivery}
                transactionId={id}
                isBarter={isBarter}
                usesEscrow={transaction.usesEscrow}
                reviewHref={reviewHref}
                advanceVariant={hasConfirm ? "secondary" : "primary"}
              />
            ))}
          </div>
        </>
      )}

      {unseenAdvice ? <LogisticsAdvicePopup advice={unseenAdvice} /> : null}
    </div>
  );
}
