import Link from "next/link";
import {
  CircleCheck,
  FileSignature,
  Hourglass,
  Lock,
  MapPin,
  Scale,
  TriangleAlert,
  Truck,
} from "lucide-react";

import { Money } from "@/components/shared/Money";
import { TrustScore } from "@/components/shared/TrustScore";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import {
  AGREEMENT_STATE_LABELS,
  BARTER_VERDICT_LABELS,
  DELIVERY_METHOD_LABELS,
  DUAL_APPROVAL_EXPLAINER,
} from "@/lib/copy";
import { assessBarter, formatGapPercent } from "@/lib/barter";
import { formatDateTime } from "@/lib/date";
import { cn } from "@/lib/utils";

import type {
  AgreementDocument,
  AgreementParty,
  AgreementVersion,
  ParsedTerms,
} from "../types";
import { documentNumber } from "../utils";
import { TermsTable } from "./TermsTable";

/**
 * Dokumen kesepakatan satu versi — DEAL-03, DEAL-06.
 *
 * Dibaca seperti surat perjanjian sederhana: para pihak, objek & nilai,
 * pengantaran, ketentuan, lalu blok persetujuan. Ketentuan ditulis dari
 * aturan bisnis yang benar-benar ditegakkan sistem (BR-01, BR-06, BR-08,
 * BR-10, DEAL-08), bukan pasal hiasan.
 */

const STATE_TONE = {
  draft: { tone: "default", icon: FileSignature },
  pending_signatures: { tone: "warning", icon: Hourglass },
  locked: { tone: "success", icon: Lock },
  superseded: { tone: "default", icon: FileSignature },
  cancelled: { tone: "danger", icon: FileSignature },
} as const;

export function AgreementDocumentView({
  document,
  version,
}: {
  document: AgreementDocument;
  version: AgreementVersion;
}) {
  const state = STATE_TONE[version.state];
  const StateIcon = state.icon;
  const isBarter = version.terms.kind === "barter";
  const supplierRole = isBarter ? "Pemilik barang" : "Penjual";
  const buyerRole = isBarter ? "Penawar barter" : "Pembeli";
  const usesEscrow =
    version.terms.kind === "sale" ||
    (version.terms.kind === "barter" && version.terms.balancePayment !== null);

  return (
    <article
      aria-labelledby="judul-dokumen"
      className="rounded-lg border border-border bg-surface print:border-0"
    >
      {/* Kepala dokumen */}
      <header className="space-y-3 border-b border-border p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileSignature className="size-4" aria-hidden="true" />
            {documentNumber(document.transactionId, version.version)}
          </p>
          <Badge tone={state.tone}>
            <StateIcon aria-hidden="true" />
            {AGREEMENT_STATE_LABELS[version.state]}
          </Badge>
        </div>
        <h2 id="judul-dokumen" className="text-h2">
          Kesepakatan {isBarter ? "Barter" : "Jual-Beli"} {document.listingTitle}
        </h2>
        <p className="text-sm text-muted-foreground">
          Versi {version.version} · dibuat{" "}
          {version.createdByViewer ? "Anda" : version.createdByName} ·{" "}
          {formatDateTime(version.createdAt)}
          {version.lockedAt ? ` · terkunci ${formatDateTime(version.lockedAt)}` : null}
        </p>
      </header>

      <div className="space-y-8 p-4 sm:p-6">
        {version.state === "superseded" && version.supersededByVersion ? (
          <Alert
            tone="info"
            title={`Versi ini sudah diganti versi ${version.supersededByVersion}`}
          >
            Persetujuan pada versi ini tidak berlaku lagi.{" "}
            <Link
              href={`/transaksi/${document.transactionId}/kesepakatan?versi=${version.supersededByVersion}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              Buka versi {version.supersededByVersion}
            </Link>
          </Alert>
        ) : null}

        {version.changes.length > 0 ? (
          <section
            aria-labelledby="perubahan"
            className="rounded-md border border-border bg-surface-muted p-4"
          >
            <h3 id="perubahan" className="text-body-strong">
              Berubah dari versi {version.version - 1}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {version.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <DocSection number={1} title="Para pihak">
          <div className="grid gap-3 sm:grid-cols-2">
            <PartyBlock role={supplierRole} party={document.supplier} />
            <PartyBlock role={buyerRole} party={document.buyer} />
          </div>
        </DocSection>

        <DocSection
          number={2}
          title={isBarter ? "Barang yang ditukar" : "Barang dan harga"}
        >
          <TermsTable
            terms={version.terms}
            supplierName={document.supplier.fullName}
            buyerName={document.buyer.fullName}
          />
          {version.terms.kind === "barter" ? (
            <BarterAssessmentNote
              terms={version.terms}
              acknowledged={document.barterAssessment?.warningAcknowledged ?? false}
            />
          ) : null}
        </DocSection>

        <DocSection number={3} title="Pengantaran">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Cara</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium">
                {version.deliveryMethod === "buyer_pickup" ? (
                  <MapPin className="size-4" aria-hidden="true" />
                ) : (
                  <Truck className="size-4" aria-hidden="true" />
                )}
                {DELIVERY_METHOD_LABELS[version.deliveryMethod]}
                {isBarter ? " (kedua arah)" : null}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Jadwal</dt>
              <dd className="mt-0.5 font-medium">
                {version.scheduledAt
                  ? formatDateTime(version.scheduledAt)
                  : "Disepakati lewat obrolan"}
              </dd>
            </div>
            {version.note ? (
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Catatan</dt>
                <dd className="mt-0.5 whitespace-pre-line">{version.note}</dd>
              </div>
            ) : null}
          </dl>
        </DocSection>

        <DocSection number={4} title="Ketentuan">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground marker:text-foreground">
            <li>{DUAL_APPROVAL_EXPLAINER}</li>
            <li>
              Isi dan nilai pada versi yang disetujui dibekukan. Perubahan harga atau stok
              listing setelahnya tidak mengubah kesepakatan ini.
            </li>
            <li>
              Mengubah isi setelah ada persetujuan membuat versi baru dan membatalkan
              semua persetujuan versi sebelumnya.
            </li>
            {usesEscrow ? (
              <>
                <li>
                  {isBarter
                    ? "Uang penyeimbang ditahan rekening bersama Tanera dan diteruskan setelah kedua pihak mengonfirmasi penerimaan."
                    : "Pembayaran ditahan rekening bersama Tanera dan diteruskan ke penjual setelah pembeli menekan Konfirmasi Penerimaan."}{" "}
                  Bila tidak ada konfirmasi dalam 72 jam setelah barang ditandai tiba,
                  dana diteruskan otomatis.
                </li>
                <li>
                  Setelah dana ditahan, transaksi tidak dapat dibatalkan dari aplikasi.
                  Masalah diselesaikan bersama lewat obrolan.
                </li>
              </>
            ) : (
              <li>
                Tidak ada uang yang berpindah. Barter selesai setelah kedua pihak saling
                mengonfirmasi penerimaan barang.
              </li>
            )}
            <li>
              Kuantitas ditahan dari etalase sejak kesepakatan terkunci, dan baru
              dikurangi dari stok saat barang diterima.
            </li>
            <li>
              Nomor telepon dan alamat lengkap kedua pihak saling terbuka setelah
              kesepakatan terkunci.
            </li>
            <li>
              Membatalkan sepihak setelah kesepakatan terkunci mengurangi Trust Score.
            </li>
          </ol>
        </DocSection>

        <DocSection number={5} title="Persetujuan">
          <div className="grid gap-3 sm:grid-cols-2">
            {version.signatures.map((signature) => (
              <div
                key={signature.role}
                className={cn(
                  "rounded-md border p-4",
                  signature.signedAt
                    ? "border-success/30 bg-success-soft"
                    : "border-dashed border-border-strong",
                )}
              >
                <p className="text-label uppercase text-muted-foreground">
                  {signature.role === "supplier" ? supplierRole : buyerRole}
                </p>
                <p className="mt-1 text-body-strong">
                  {signature.name}
                  {signature.isViewer ? " (Anda)" : null}
                </p>
                {signature.signedAt ? (
                  <>
                    <p className="mt-2 flex items-center gap-2 text-sm font-medium text-success">
                      <CircleCheck className="size-4" aria-hidden="true" />
                      ACC {formatDateTime(signature.signedAt)}
                    </p>
                    {signature.ipHashShort ? (
                      <p className="mt-1 text-caption text-muted-foreground">
                        Jejak audit: {signature.ipHashShort}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Hourglass className="size-4" aria-hidden="true" />
                    {version.state === "superseded"
                      ? "Tidak berlaku"
                      : "Belum menyetujui"}
                  </p>
                )}
              </div>
            ))}
          </div>
        </DocSection>
      </div>
    </article>
  );
}

function DocSection({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-body-strong">
        <span className="text-numeric mr-2 text-muted-foreground">{number}.</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function PartyBlock({ role, party }: { role: string; party: AgreementParty }) {
  return (
    <div className="rounded-md border border-border p-4">
      <p className="text-label uppercase text-muted-foreground">{role}</p>
      <p className="mt-1 text-body-strong">
        {party.fullName}
        {party.isViewer ? " (Anda)" : null}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {party.username ? <span>@{party.username}</span> : null}
        {party.areaLabel ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden="true" />
            {party.areaLabel}
          </span>
        ) : null}
        <TrustScore score={party.trustScore} />
      </p>
    </div>
  );
}

function BarterAssessmentNote({
  terms,
  acknowledged,
}: {
  terms: Extract<ParsedTerms, { kind: "barter" }>;
  acknowledged: boolean;
}) {
  // Dihitung ulang dari isi versi ini oleh kode, bukan disalin dari AI.
  const assessment = assessBarter(
    terms.buyerSide.reduce((sum, item) => sum + item.value, 0),
    terms.supplierSide.reduce((sum, item) => sum + item.value, 0),
    terms.balancePayment,
  );
  const unbalanced = assessment.verdict === "unbalanced";

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-md border p-3 text-sm",
        unbalanced
          ? "border-warning/30 bg-warning-soft"
          : "border-border bg-surface-muted",
      )}
    >
      {unbalanced ? (
        <TriangleAlert
          className="mt-0.5 size-4 shrink-0 text-warning"
          aria-hidden="true"
        />
      ) : (
        <Scale
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      <p>
        Penilaian nilai versi ini, termasuk uang penyeimbang:{" "}
        <span className="font-medium">{BARTER_VERDICT_LABELS[assessment.verdict]}</span>{" "}
        (selisih <Money amount={assessment.gapAmount} className="font-normal" />,{" "}
        {formatGapPercent(assessment.gapPercent)}).
        {unbalanced && acknowledged
          ? " Peringatan sudah ditampilkan dan pertukaran tetap dilanjutkan."
          : null}{" "}
        Penilaian adalah rekomendasi, bukan penghalang.
      </p>
    </div>
  );
}
