import { Footprints } from "lucide-react";

import { formatApproximateDistance } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/lib/config/site";

/** Kuantitas + satuan, mis. `2,5 kg`. */
export function Quantity({
  value,
  unit,
  className,
}: {
  value: number;
  unit: string;
  className?: string;
}) {
  const formatted = new Intl.NumberFormat(siteConfig.locale, {
    maximumFractionDigits: 2,
  }).format(value);

  return (
    <span className={cn("text-numeric", className)}>
      {formatted} {unit}
    </span>
  );
}

/**
 * Jarak perkiraan.
 *
 * Selalu dengan tanda `±` karena titik sudah di-snap grid ±300 m — menulis
 * `1,187 km` akan memberi sinyal palsu tentang ketepatan (SPEC.md §9.9).
 */
export function Distance({
  meters,
  withIcon = true,
  className,
}: {
  meters: number;
  withIcon?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      {withIcon ? (
        <Footprints className="size-4 text-muted-foreground" aria-hidden="true" />
      ) : null}
      {formatApproximateDistance(meters)}
    </span>
  );
}
