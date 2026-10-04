import type { Metadata } from "next";
import { CircleCheck, Lock } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Money } from "@/components/shared/Money";
import { Alert } from "@/components/ui/Alert";
import { PayButton, getPaymentPage } from "@/features/escrow";
import { TransactionHeader, getTransactionDetail } from "@/features/transaction";
import { env } from "@/lib/config/env";
import { ESCROW_AUTO_RELEASE_EXPLAINER, ESCROW_EXPLAINER } from "@/lib/copy";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Pembayaran",
  robots: { index: false },
};

/** Pembayaran ke rekening bersama — DEAL-07, SPEC.md §4.4 `/transaksi/[id]/bayar`. */
export default async function PaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOnboardedPage();
  const { id } = await params;
  const [transaction, payment] = await Promise.all([
    getTransactionDetail(id),
    getPaymentPage(id),
  ]);

  const header = (
    <TransactionHeader
      transaction={transaction}
      title="Pembayaran"
      backHref={`/transaksi/${id}`}
      backLabel="Kembali ke transaksi"
    />
  );

  if (!payment.canPay) {
    const copy = {
      already_paid: {
        icon: CircleCheck,
        title: "Pembayaran sudah diterima",
        description:
          "Dana Anda ditahan Tanera dan baru diteruskan setelah barang Anda terima.",
      },
      not_payer: {
        icon: Lock,
        title: "Pembayaran dilakukan pihak lain",
        description: `Pada transaksi ini yang membayar adalah ${transaction.counterpart.fullName}. Anda akan diberi tahu saat dana sudah ditahan.`,
      },
      not_ready: {
        icon: Lock,
        title: "Belum waktunya membayar",
        description:
          "Pembayaran dibuka setelah dokumen kesepakatan disetujui kedua pihak.",
      },
    }[payment.blockedReason ?? "not_ready"];

    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          icon={copy.icon}
          title={copy.title}
          description={copy.description}
          action={{ label: "Lihat Transaksi", href: `/transaksi/${id}` }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section
          aria-labelledby="rincian-bayar"
          className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <h2 id="rincian-bayar" className="text-body-strong">
            Rincian
          </h2>
          <ul className="divide-y divide-border">
            {payment.lines.map((line) => (
              <li key={line.label} className="py-3 first:pt-0">
                <p className="font-medium">{line.label}</p>
                <p className="text-sm text-muted-foreground">{line.detail}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="font-medium">Total dibayar</dt>
              <dd>
                <Money amount={payment.amount} />
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-muted-foreground">
              <dt>Biaya layanan, dipotong dari dana {payment.payeeName}</dt>
              <dd>
                <Money amount={payment.serviceFee} className="font-normal" />
              </dd>
            </div>
          </dl>

          <div className="space-y-2 rounded-md bg-surface-muted p-4 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <Lock className="size-4 text-primary" aria-hidden="true" />
              Cara kerja rekening bersama
            </p>
            <p className="text-muted-foreground">{ESCROW_EXPLAINER}</p>
            <p className="text-muted-foreground">{ESCROW_AUTO_RELEASE_EXPLAINER}</p>
          </div>

          <Alert tone="warning" title="Setelah dibayar, transaksi tidak dapat dibatalkan">
            Bila ada masalah dengan barang, bicarakan dengan {payment.payeeName} lewat
            obrolan sebelum menekan Konfirmasi Penerimaan.
          </Alert>
        </section>

        <aside
          aria-label="Bayar"
          className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5 lg:sticky lg:top-[calc(theme(spacing.topbar)+1.5rem)]"
        >
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Jumlah yang dibayar</p>
            <Money amount={payment.amount} className="text-h2" />
          </div>
          <PayButton transactionId={id} label="Bayar Sekarang" />
          <p className="text-caption text-muted-foreground">
            Metode pembayaran (QRIS, transfer bank, dompet digital) dipilih di jendela
            pembayaran Midtrans.
          </p>
          {!env.isProduction ? (
            <Alert tone="info" title="Mode sandbox">
              Pembayaran memakai sandbox Midtrans, tanpa uang sungguhan. Status baru
              berubah setelah notifikasi Midtrans diterima atau rekonsiliasi berjalan.
            </Alert>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
