import type { Metadata } from "next";
import Link from "next/link";
import { Receipt, Repeat } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { AgreementComposerDialog, getAgreementComposer } from "@/features/agreement";
import { ChatListingCard, ChatRoom, getThread } from "@/features/chat";
import {
  BuyDialog,
  NextStepBanner,
  getPurchaseListing,
  getTransactionForThread,
} from "@/features/transaction";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Ruang Negosiasi",
  robots: { index: false },
};

/**
 * Ruang negosiasi — DEAL-01, DEAL-02, DEAL-03.
 *
 * Halaman menyusun panel konteks dari tiga fitur (obrolan, transaksi,
 * kesepakatan) dan menyerahkannya ke `ChatRoom` sebagai `aside`.
 */
export default async function ChatRoomPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  await requireOnboardedPage();
  const { threadId } = await params;
  const thread = await getThread(threadId);
  const transaction = await getTransactionForThread(threadId);

  const finished =
    !transaction ||
    transaction.status === "completed" ||
    transaction.status === "cancelled";
  const composer =
    transaction && !finished ? await getAgreementComposer(transaction.id) : null;
  const isBuyer = thread.viewerRole === "buyer";
  const purchase =
    finished && isBuyer ? await getPurchaseListing(thread.listing.id) : null;
  const canBarter = finished && isBuyer && thread.listing.tradeMode !== "sell";

  const aside = (
    <>
      <ChatListingCard listing={thread.listing} />

      {transaction ? (
        <>
          <NextStepBanner step={transaction.nextStep} compact />
          {composer ? (
            <AgreementComposerDialog
              composer={composer}
              triggerBlock
              triggerVariant={
                composer.mode === "create" && transaction.nextStep.actor === "viewer"
                  ? "primary"
                  : "secondary"
              }
            />
          ) : null}
          <Button asChild variant="secondary" block>
            <Link href={`/transaksi/${transaction.id}`}>
              <Receipt aria-hidden="true" />
              Lihat Transaksi
            </Link>
          </Button>
        </>
      ) : null}

      {finished && isBuyer && (purchase || canBarter) ? (
        <section
          aria-label="Mulai transaksi"
          className="space-y-3 rounded-lg border border-border bg-surface p-4"
        >
          <p className="text-sm text-muted-foreground">
            {transaction
              ? "Transaksi sebelumnya sudah berakhir. Mulai lagi bila ingin bertransaksi."
              : "Sudah cocok? Mulai pembelian atau ajukan barter untuk barang ini."}
          </p>
          {purchase ? <BuyDialog listing={purchase} triggerBlock /> : null}
          {canBarter ? (
            <Button asChild variant="barter" block>
              <Link href={`/barter/baru?listing=${thread.listing.id}`}>
                <Repeat aria-hidden="true" />
                Ajukan Barter
              </Link>
            </Button>
          ) : null}
        </section>
      ) : null}

      {!transaction && !isBuyer ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">
          {thread.counterpart.fullName} belum memulai pembelian atau barter. Jawab
          pertanyaannya di sini; transaksi dimulai dari pihak pembeli.
        </p>
      ) : null}
    </>
  );

  return <ChatRoom thread={thread} aside={aside} />;
}
