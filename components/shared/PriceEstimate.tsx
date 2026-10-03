import { CircleCheck, Info, TriangleAlert } from "lucide-react";

import { Money, MoneyRange } from "@/components/shared/Money";
import { PRICE_DEVIATION_WARNING_PERCENT } from "@/lib/config/constants";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

/**
 * Estimasi harga pasar — MKT-05 (rentang wajar) dan MKT-06 (peringatan bila
 * harga menyimpang lebih dari ambang). Dipakai form listing dan detail
 * produk, supaya keduanya membaca angka dan aturan yang sama.
 *
 * Sumber selalu ditulis: data pasar (`data per <tanggal>`) atau nilai acuan
 * internal (SPEC.md §9.10). Panel ini tidak pernah menghalangi form.
 */

export type PriceRange = {
  min: number;
  max: number;
  avg: number;
  unit: string;
  source: string;
  observedAt: string;
  isInternalFallback: boolean;
};

const SOURCE_LABEL: Record<string, string> = {
  pihps_bi: "PIHPS Bank Indonesia",
  badanpangan: "Panel Harga Badan Pangan",
};

export function PriceEstimate({
  range,
  pricePerUnit,
  unit,
  perspective,
  className,
}: {
  range: PriceRange | null;
  pricePerUnit: number | null;
  unit: string | null;
  /** `seller` di form listing, `buyer` di halaman produk — kalimatnya berbeda. */
  perspective: "seller" | "buyer";
  className?: string;
}) {
  if (!range) {
    return (
      <p
        className={cn("flex items-start gap-2 text-sm text-muted-foreground", className)}
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Belum ada data harga pasar untuk kategori ini.
      </p>
    );
  }

  const comparable = pricePerUnit !== null && pricePerUnit > 0 && unit === range.unit;
  const deviation = comparable ? ((pricePerUnit - range.avg) / range.avg) * 100 : null;
  const outside =
    deviation !== null && Math.abs(deviation) > PRICE_DEVIATION_WARNING_PERCENT;
  const rounded = deviation !== null ? Math.round(Math.abs(deviation)) : 0;

  return (
    <section
      aria-label="Estimasi harga pasar"
      className={cn(
        "space-y-2 rounded-lg border border-border bg-surface-muted p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-muted-foreground">Rentang harga pasar</p>
        <p className="text-sm font-semibold">
          <MoneyRange min={range.min} max={range.max} /> / {range.unit}
        </p>
      </div>
      <p className="text-caption text-muted-foreground">
        Rata-rata <Money amount={range.avg} className="text-caption" /> / {range.unit} ·{" "}
        {range.isInternalFallback
          ? "nilai acuan internal Tanera"
          : `${SOURCE_LABEL[range.source] ?? range.source}, data per ${formatDate(range.observedAt)}`}
      </p>

      {pricePerUnit !== null && pricePerUnit > 0 && !comparable ? (
        <p className="text-caption text-muted-foreground">
          Satuan berbeda dari data pasar ({range.unit}), jadi harga tidak dibandingkan.
        </p>
      ) : null}

      {comparable && deviation !== null ? (
        outside ? (
          <p className="flex items-start gap-2 text-sm text-warning" role="status">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="text-foreground">
              {perspective === "seller" ? "Harga Anda" : "Harga ini"} {rounded}%{" "}
              {deviation > 0 ? "di atas" : "di bawah"} rata-rata pasar.{" "}
              {perspective === "seller"
                ? "Periksa kembali sebelum menyimpan."
                : "Tanyakan alasannya ke supplier bila ragu."}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2 text-sm text-success" role="status">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="text-foreground">
              {perspective === "seller" ? "Harga Anda" : "Harga ini"} dalam rentang wajar.
            </span>
          </p>
        )
      ) : null}
    </section>
  );
}
