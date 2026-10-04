import { CircleCheck, Scale, TriangleAlert } from "lucide-react";

import { AiNotice } from "@/components/shared/AiNotice";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import type { BalancePayment, BarterAssessment } from "@/lib/barter";
import {
  BARTER_BALANCED_MAX_GAP_PERCENT,
  BARTER_UNBALANCED_MIN_GAP_PERCENT,
} from "@/lib/config/constants";
import { BARTER_VERDICT_LABELS, FALLBACK_NOTICES } from "@/lib/copy";
import { formatRupiah } from "@/lib/money";

import type { ArbiterRecommendation, ArbiterResult } from "../types";
import { formatGapPercent } from "@/lib/barter";

/**
 * Panel Fair-Trade Arbiter — MKT-11, MKT-12, SPEC.md §4.9 (`/barter/baru`).
 *
 * Bagian atas adalah ANGKA DARI KODE: nilai tiap baris, total kedua sisi,
 * selisih Rp & %, putusan, dan ambangnya — selalu tampil, juga saat AI gagal,
 * agar panel tidak pernah menjadi kotak hitam. Bagian bawah adalah penjelasan
 * dan satu rekomendasi dari AI, dibungkus `AiNotice`.
 *
 * Komponen presentasional; status & aksi dikelola `BarterComposer`.
 */

export type ArbiterLine = {
  key: string;
  name: string;
  quantity: number;
  unit: string;
  valuePerUnit: number;
  value: number;
};

const VERDICT_STYLE = {
  balanced: { tone: "success", icon: CircleCheck },
  favors_supplier: { tone: "info", icon: Scale },
  favors_buyer: { tone: "info", icon: Scale },
  unbalanced: { tone: "warning", icon: TriangleAlert },
} as const;

export function ArbiterPanel({
  requested,
  offered,
  assessment,
  balance,
  supplierName,
  ai,
  aiLoading,
  referenceSource,
  onApply,
  onClearBalance,
}: {
  requested: ArbiterLine;
  offered: ArbiterLine[];
  assessment: BarterAssessment;
  balance: BalancePayment | null;
  supplierName: string;
  ai: ArbiterResult["ai"] | undefined;
  aiLoading: boolean;
  referenceSource: string;
  onApply: (recommendation: ArbiterRecommendation) => void;
  onClearBalance: () => void;
}) {
  const style = VERDICT_STYLE[assessment.verdict];
  const VerdictIcon = style.icon;
  const verdictLabel =
    assessment.verdict === "favors_supplier"
      ? `Cenderung menguntungkan ${supplierName}`
      : assessment.verdict === "favors_buyer"
        ? "Cenderung menguntungkan Anda"
        : BARTER_VERDICT_LABELS[assessment.verdict];

  return (
    <section
      aria-labelledby="penilaian-nilai"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="penilaian-nilai" className="text-body-strong">
          Penilaian nilai
        </h2>
        <Badge tone={style.tone}>
          <VerdictIcon aria-hidden="true" />
          {verdictLabel}
        </Badge>
      </div>

      {/* Dasar perhitungan — dihitung kode, bukan AI */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[18rem] text-sm">
          <caption className="sr-only">Dasar perhitungan nilai barter</caption>
          <tbody>
            <tr>
              <th
                colSpan={2}
                scope="colgroup"
                className="pb-1 text-left text-label uppercase text-muted-foreground"
              >
                Anda terima
              </th>
            </tr>
            <ValueRow line={requested} />
            <tr>
              <th
                colSpan={2}
                scope="colgroup"
                className="pb-1 pt-3 text-left text-label uppercase text-muted-foreground"
              >
                Anda serahkan
              </th>
            </tr>
            {offered.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-1 text-muted-foreground">
                  Belum ada barang dipilih
                </td>
              </tr>
            ) : (
              offered.map((line) => <ValueRow key={line.key} line={line} />)
            )}
            {balance ? (
              <tr>
                <td className="py-1">
                  Uang penyeimbang dari{" "}
                  {balance.payer === "buyer" ? "Anda" : supplierName}
                  <Button
                    variant="link"
                    size="sm"
                    className="ml-2 h-auto p-0"
                    onClick={onClearBalance}
                  >
                    Hapus
                  </Button>
                </td>
                <td className="py-1 text-right">
                  <Money amount={balance.amount} />
                </td>
              </tr>
            ) : null}
          </tbody>
          <tfoot className="border-t border-border">
            <tr>
              <th scope="row" className="pt-2 text-left font-medium">
                Nilai Anda terima
              </th>
              <td className="pt-2 text-right">
                <Money
                  amount={
                    assessment.requestedTotal +
                    (balance?.payer === "supplier" ? balance.amount : 0)
                  }
                />
              </td>
            </tr>
            <tr>
              <th scope="row" className="text-left font-medium">
                Nilai Anda serahkan
              </th>
              <td className="text-right">
                <Money
                  amount={
                    assessment.offeredTotal +
                    (balance?.payer === "buyer" ? balance.amount : 0)
                  }
                />
              </td>
            </tr>
            <tr>
              <th scope="row" className="pt-1 text-left font-semibold">
                Selisih
              </th>
              <td className="pt-1 text-right">
                <Money amount={assessment.gapAmount} /> (
                {formatGapPercent(assessment.gapPercent)})
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-caption text-muted-foreground">
        Seimbang bila selisih ≤ {BARTER_BALANCED_MAX_GAP_PERCENT}%, cenderung
        menguntungkan satu pihak bila {BARTER_BALANCED_MAX_GAP_PERCENT}–
        {BARTER_UNBALANCED_MIN_GAP_PERCENT}%, tidak seimbang bila di atas{" "}
        {BARTER_UNBALANCED_MIN_GAP_PERCENT}%. {referenceSource}
      </p>

      {/* Penjelasan & rekomendasi — AI */}
      {offered.length === 0 ? null : aiLoading && !ai ? (
        <div
          className="space-y-2 rounded-lg border border-info/20 bg-info-soft p-4"
          aria-busy="true"
        >
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : ai === null ? (
        <Alert tone="info">{FALLBACK_NOTICES.arbiterUnavailable}</Alert>
      ) : ai ? (
        <AiNotice
          feature="barterArbiter"
          className={aiLoading ? "opacity-70" : undefined}
        >
          <p>{ai.explanation}</p>
          <Recommendation
            recommendation={ai.recommendation}
            balanceApplied={balance !== null}
            onApply={onApply}
          />
          {ai.pairingNote ? (
            <p className="text-sm text-muted-foreground">{ai.pairingNote}</p>
          ) : null}
        </AiNotice>
      ) : null}
    </section>
  );
}

function ValueRow({ line }: { line: ArbiterLine }) {
  return (
    <tr>
      <td className="py-1 pr-3">
        {line.name}{" "}
        <span className="text-muted-foreground">
          <Quantity value={line.quantity} unit={line.unit} className="font-normal" /> ×{" "}
          {formatRupiah(line.valuePerUnit)}
        </span>
      </td>
      <td className="py-1 text-right">
        <Money amount={line.value} className="font-normal" />
      </td>
    </tr>
  );
}

function Recommendation({
  recommendation,
  balanceApplied,
  onApply,
}: {
  recommendation: ArbiterRecommendation;
  balanceApplied: boolean;
  onApply: (recommendation: ArbiterRecommendation) => void;
}) {
  if (recommendation.kind === "none") return null;
  if (recommendation.kind === "balance_payment" && balanceApplied) {
    return <p className="text-sm font-medium">Uang penyeimbang sudah diterapkan.</p>;
  }

  const applicable =
    recommendation.kind === "adjust_quantity" ||
    recommendation.kind === "balance_payment";
  const label =
    recommendation.kind === "adjust_quantity"
      ? `Ubah jumlah menjadi ${recommendation.toQuantity}`
      : recommendation.kind === "balance_payment"
        ? `Tambah penyeimbang ${formatRupiah(recommendation.amount)}`
        : null;

  return (
    <div className="space-y-2 rounded-md border border-info/20 bg-surface p-3">
      <p className="text-label uppercase text-muted-foreground">Rekomendasi</p>
      <p className="text-sm">{recommendation.reason}</p>
      {recommendation.kind === "add_item" ? (
        <p className="text-sm text-muted-foreground">
          Misalnya {recommendation.suggestedCategory.toLowerCase()} senilai sekitar{" "}
          {formatRupiah(recommendation.approximateValue)}.
        </p>
      ) : null}
      {applicable && label ? (
        <Button variant="barter" size="sm" onClick={() => onApply(recommendation)}>
          {label}
        </Button>
      ) : null}
    </div>
  );
}
