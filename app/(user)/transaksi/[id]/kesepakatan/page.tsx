import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, FileSignature, Hourglass } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  AgreementComposerDialog,
  AgreementDocumentView,
  AgreementVersionHistory,
  PrintButton,
  SignaturePanel,
  getAgreementComposer,
  getAgreementDocument,
  signConsequences,
} from "@/features/agreement";
import { TransactionHeader, getTransactionDetail } from "@/features/transaction";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Dokumen Kesepakatan",
  robots: { index: false },
};

/**
 * Dokumen kesepakatan — DEAL-03 sampai DEAL-06. Baca isi lengkap, lihat
 * riwayat versi, lalu ACC. `?versi=N` membuka versi lama (hanya baca).
 */
export default async function AgreementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage();
  const { id } = await params;
  const { versi } = await searchParams;
  const [transaction, document, composer] = await Promise.all([
    getTransactionDetail(id),
    getAgreementDocument(id),
    getAgreementComposer(id),
  ]);

  const header = (
    <TransactionHeader
      transaction={transaction}
      title="Dokumen Kesepakatan"
      backHref={`/transaksi/${id}`}
      backLabel="Kembali ke transaksi"
    />
  );

  if (document.versions.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          icon={FileSignature}
          title="Belum ada dokumen kesepakatan"
          description="Sepakati jumlah, harga, dan jadwal lewat obrolan, lalu salah satu pihak membuat dokumen untuk disetujui berdua."
          action={
            transaction.threadId
              ? { label: "Buka Obrolan", href: `/obrolan/${transaction.threadId}` }
              : undefined
          }
        />
        {composer ? (
          <div className="mx-auto max-w-sm">
            <AgreementComposerDialog
              composer={composer}
              triggerVariant="secondary"
              triggerBlock
            />
          </div>
        ) : null}
      </div>
    );
  }

  const requested = typeof versi === "string" ? Number(versi) : null;
  const selected =
    document.versions.find((v) => v.version === requested) ??
    document.versions.find((v) => v.version === document.currentVersion) ??
    document.versions.at(-1);
  if (!selected) notFound();

  const isCurrent = selected.version === document.currentVersion;
  const viewerSignature = selected.signatures.find((s) => s.isViewer);
  const counterpartSignature = selected.signatures.find((s) => !s.isViewer);
  const counterpartName =
    document.viewerRole === "supplier"
      ? document.buyer.fullName
      : document.supplier.fullName;

  return (
    <div className="space-y-6">
      {header}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <AgreementDocumentView document={document} version={selected} />

        <aside
          className="space-y-4 lg:sticky lg:top-[calc(theme(spacing.topbar)+1.5rem)] print:hidden"
          aria-label="Persetujuan dan riwayat"
        >
          {isCurrent && document.viewerCanSign ? (
            <SignaturePanel
              agreementId={selected.id}
              version={selected.version}
              transactionId={document.transactionId}
              counterpartName={counterpartName}
              counterpartSigned={Boolean(counterpartSignature?.signedAt)}
              consequences={signConsequences(document)}
            />
          ) : null}

          {isCurrent &&
          selected.state === "pending_signatures" &&
          viewerSignature?.signedAt ? (
            <Alert tone="info" icon={Hourglass} title={`Menunggu ${counterpartName}`}>
              Anda sudah ACC versi {selected.version}. Kesepakatan terkunci begitu{" "}
              {counterpartName} ikut menyetujui.
            </Alert>
          ) : null}

          {selected.state === "locked" ? (
            <Alert tone="success" icon={CircleCheck} title="Disepakati kedua pihak">
              Isi kesepakatan ini terkunci dan tidak dapat diubah.{" "}
              <Link
                href={`/transaksi/${id}`}
                className="text-primary underline-offset-4 hover:underline"
              >
                Lanjutkan di halaman transaksi
              </Link>
            </Alert>
          ) : null}

          {composer && document.viewerCanRevise && isCurrent ? (
            <AgreementComposerDialog
              composer={composer}
              triggerVariant="secondary"
              triggerBlock
            />
          ) : null}

          <AgreementVersionHistory
            document={document}
            selectedVersion={selected.version}
          />

          <div className="flex flex-wrap gap-2">
            <PrintButton />
            {transaction.threadId ? (
              <Button asChild variant="ghost">
                <Link href={`/obrolan/${transaction.threadId}`}>Buka Obrolan</Link>
              </Button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
