import type { Metadata } from "next";

import {
  AgreementComposerDialog,
  AgreementSummaryCard,
  getAgreementComposer,
  getAgreementOverview,
} from "@/features/agreement";
import {
  DeliverySummaryCard,
  LogisticsAdvicePopup,
  getDeliveryOverview,
} from "@/features/delivery";
import { EscrowPanel, getEscrowSummary } from "@/features/escrow";
import { ReviewCard, getTransactionReview } from "@/features/reputation";
import {
  CancelTransactionDialog,
  NextStepBanner,
  PartiesCard,
  TransactionHeader,
  TransactionProgress,
  TransactionTimeline,
  getTransactionDetail,
} from "@/features/transaction";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Detail Transaksi",
  robots: { index: false },
};

/**
 * Detail transaksi — SPEC.md §4.9, urutan isi:
 * status + "menunggu apa, dari siapa" · tracking bar · Saran Logistik AI ·
 * dokumen kesepakatan + riwayat versi · rekening bersama · pihak + kontak ·
 * jejak peristiwa · tombol sesuai peran & status.
 */
export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOnboardedPage();
  const { id } = await params;
  const transaction = await getTransactionDetail(id);
  const [agreement, composer, escrow, delivery, review] = await Promise.all([
    getAgreementOverview(id),
    getAgreementComposer(id),
    getEscrowSummary(id),
    getDeliveryOverview(id),
    getTransactionReview(id),
  ]);

  const supplierName =
    transaction.viewerRole === "supplier" ? "Anda" : transaction.counterpart.fullName;
  const buyerName =
    transaction.viewerRole === "buyer" ? "Anda" : transaction.counterpart.fullName;
  // LOG-05: pop-up sekali untuk saran pengirim yang belum pernah ditampilkan.
  const unseenAdvice = delivery.deliveries.find(
    (d) => d.viewerIsSender && d.status === "preparing" && d.advice && !d.advice.shown,
  )?.advice;

  return (
    <div className="space-y-6">
      <TransactionHeader transaction={transaction} />
      <NextStepBanner step={transaction.nextStep} />
      <TransactionProgress transaction={transaction} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-4">
          {delivery.deliveries.length > 0 ? (
            <DeliverySummaryCard overview={delivery} />
          ) : null}
          <AgreementSummaryCard
            overview={agreement}
            supplierName={supplierName}
            buyerName={buyerName}
          />
          {review ? (
            <ReviewCard
              review={review}
              title={
                transaction.viewerRole === "supplier"
                  ? "Ulasan dari pembeli"
                  : "Ulasan Anda"
              }
            />
          ) : null}
          <TransactionTimeline events={transaction.events} />
        </div>

        <aside className="space-y-4" aria-label="Dana, pihak, dan tindakan">
          <EscrowPanel escrow={escrow} />
          <PartiesCard transaction={transaction} />
          {composer ? (
            <AgreementComposerDialog
              composer={composer}
              triggerVariant="secondary"
              triggerBlock
            />
          ) : null}
          {transaction.canCancel ? (
            <CancelTransactionDialog
              transactionId={transaction.id}
              agreementLocked={transaction.agreementLocked}
            />
          ) : null}
        </aside>
      </div>

      {unseenAdvice ? <LogisticsAdvicePopup advice={unseenAdvice} /> : null}
    </div>
  );
}
