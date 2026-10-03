import { Footprints } from "lucide-react";

import { formatApproximateDistance } from "@/lib/geo";
import { cn } from "@/lib/utils";

/**
 * Komponen penampil jarak perkiraan (SPEC.md §9.9).
 *
 * Menampilkan jarak yang sudah dibulatkan (mis. "± 1,2 km" atau "< 500 m")
 * dengan ikon footprints sesuai pakem design system §9.5.
 */
export function Distance({
  meters,
  showIcon = true,
  className,
}: {
  meters: number | null | undefined;
  showIcon?: boolean;
  className?: string;
}) {
  if (meters === null || meters === undefined) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-caption text-muted-foreground",
        className,
      )}
    >
      {showIcon && <Footprints className="size-3.5 shrink-0" aria-hidden="true" />}
      <span>{formatApproximateDistance(meters)}</span>
    </span>
  );
}
