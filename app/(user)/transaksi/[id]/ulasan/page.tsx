import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessageSquareQuote } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { ReviewCard, ReviewForm, getReviewPage } from "@/features/reputation";
import { TransactionHeader, getTransactionDetail } from "@/features/transaction";
import { formatDate } from "@/lib/date";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Beri Ulasan",
  robots: { index: false },
};

/**
 * Ulasan — BR-11. Hanya pembeli, hanya transaksi `completed`, satu kali,
 * dalam 30 hari. Penjual yang membuka halaman ini dikembalikan ke detail
 * transaksi, tempat ulasan yang diterimanya ditampilkan.
 */
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOnboardedPage();
  const { id } = await params;
  const [transaction, page] = await Promise.all([
    getTransactionDetail(id),
    getReviewPage(id),
  ]);
  if (page.eligibility === "not_buyer") redirect(`/transaksi/${id}`);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <TransactionHeader
        transaction={transaction}
        title={`Ulasan untuk ${page.sellerName}`}
        backHref={`/transaksi/${id}`}
        backLabel="Kembali ke transaksi"
      />

      {page.eligibility === "eligible" ? (
        <section className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-6">
          <p className="text-sm text-muted-foreground">
            Pembelian {page.listingTitle}.{" "}
            {page.closesAt ? `Dapat diulas sampai ${formatDate(page.closesAt)}.` : null}
          </p>
          <ReviewForm
            transactionId={id}
            sellerName={page.sellerName}
            usedLogisticsAdvice={page.usedLogisticsAdvice}
          />
        </section>
      ) : page.eligibility === "already_reviewed" && page.existing ? (
        <ReviewCard review={page.existing} title="Ulasan Anda" />
      ) : (
        <EmptyState
          icon={MessageSquareQuote}
          title={
            page.eligibility === "window_closed"
              ? "Masa ulasan sudah lewat"
              : "Ulasan dibuka setelah transaksi selesai"
          }
          description={
            page.eligibility === "window_closed"
              ? "Ulasan hanya dapat diberikan dalam 30 hari setelah transaksi selesai."
              : "Konfirmasi penerimaan barang terlebih dahulu. Setelah itu Anda punya 30 hari untuk memberi ulasan."
          }
          action={{ label: "Lihat Transaksi", href: `/transaksi/${id}` }}
        />
      )}
    </div>
  );
}
