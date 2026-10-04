import Link from "next/link";
import { CircleCheck, FileSignature, Hourglass } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { DELIVERY_METHOD_LABELS } from "@/lib/copy";
import { formatDateTime } from "@/lib/date";

import type { AgreementDocument, AgreementOverview } from "../types";
import { documentNumber } from "../utils";
import { TermsTable } from "./TermsTable";

/**
 * Ringkasan dokumen kesepakatan di halaman detail transaksi — SPEC.md §4.9
 * ("dokumen kesepakatan + riwayat versi"). Isi lengkap dan tombol ACC ada di
 * halaman dokumen; kartu ini hanya mengantar ke sana.
 */
export function AgreementSummaryCard({
  overview,
  supplierName,
  buyerName,
}: {
  overview: AgreementOverview;
  supplierName: string;
  buyerName: string;
}) {
  const href = `/transaksi/${overview.transactionId}/kesepakatan`;
  const current = overview.current;

  return (
    <section
      aria-labelledby="ringkasan-kesepakatan"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h2
            id="ringkasan-kesepakatan"
            className="flex items-center gap-2 text-body-strong"
          >
            <FileSignature className="size-4 text-primary" aria-hidden="true" />
            Dokumen kesepakatan
          </h2>
          {current ? (
            <p className="text-caption text-muted-foreground">
              {documentNumber(overview.transactionId, current.version)} ·{" "}
              {overview.versionCount} versi
            </p>
          ) : null}
        </div>
        {current ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={href}>
              {overview.versionCount > 1 ? "Lihat Dokumen dan Riwayat" : "Lihat Dokumen"}
            </Link>
          </Button>
        ) : null}
      </div>

      {!current ? (
        <p className="text-sm text-muted-foreground">
          Belum ada kesepakatan. Setelah detailnya cocok di obrolan, salah satu pihak
          membuat dokumen kesepakatan untuk disetujui berdua.
        </p>
      ) : (
        <>
          <TermsTable
            terms={current.terms}
            supplierName={supplierName}
            buyerName={buyerName}
          />

          <p className="text-sm text-muted-foreground">
            {DELIVERY_METHOD_LABELS[current.deliveryMethod]}
            {current.scheduledAt ? ` · ${formatDateTime(current.scheduledAt)}` : null}
          </p>

          <ul className="grid gap-2 sm:grid-cols-2">
            {current.signatures.map((signature) => (
              <li
                key={signature.role}
                className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
              >
                {signature.signedAt ? (
                  <CircleCheck
                    className="size-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                ) : (
                  <Hourglass
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {signature.isViewer ? "Anda" : signature.name}
                  </span>
                  <span className="block text-caption text-muted-foreground">
                    {signature.signedAt
                      ? `ACC ${formatDateTime(signature.signedAt)}`
                      : "Belum ACC"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Akibat ACC bagi pengguna — ditampilkan di dialog konfirmasi `SignaturePanel`. */
export function signConsequences(document: AgreementDocument): string[] {
  const current = document.versions.find((v) => v.version === document.currentVersion);
  const counterpart =
    document.viewerRole === "supplier"
      ? document.buyer.fullName
      : document.supplier.fullName;
  const lines = [
    `Isi versi ${document.currentVersion} dibekukan begitu kedua pihak ACC. Perubahan listing setelahnya tidak berpengaruh.`,
    `Nomor telepon dan alamat lengkap Anda terbuka untuk ${counterpart} setelah kesepakatan terkunci.`,
  ];
  if (current?.terms.kind === "sale") {
    lines.push(
      document.viewerRole === "buyer"
        ? "Anda akan diminta membayar total kesepakatan. Dana ditahan Tanera sampai Anda mengonfirmasi penerimaan."
        : "Jumlah barang ditahan dari etalase Anda, dan Anda wajib mengantar sesuai jadwal setelah pembeli membayar.",
    );
  } else if (current?.terms.kind === "barter") {
    const balance = current.terms.balancePayment;
    lines.push(
      balance
        ? `Uang penyeimbang dibayar ${balance.payerName} lewat rekening bersama sebelum pengantaran dimulai.`
        : "Tanpa uang penyeimbang, kedua pihak langsung masuk tahap Diproses dan saling mengantar.",
    );
  }
  lines.push(
    "Membatalkan sepihak setelah kesepakatan terkunci mengurangi Trust Score Anda.",
  );
  return lines;
}
