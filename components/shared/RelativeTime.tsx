import {
  formatDateTime,
  formatRelative,
  formatSmartTimestamp,
  toIsoString,
} from "@/lib/date";
import { cn } from "@/lib/utils";

/**
 * Waktu relatif (`2 jam lalu`) dengan tanggal lengkap di atribut `title`,
 * supaya pembaca tetap bisa mengetahui waktu pastinya.
 *
 * Server Component: dirender di server dan tidak diperbarui sendiri. Untuk
 * daftar yang bergerak (obrolan), halaman di-revalidate, bukan jam yang
 * berdetak di klien.
 */
export function RelativeTime({
  value,
  variant = "relative",
  className,
}: {
  value: Date | string | number;
  /** `relative`: "2 jam lalu" · `smart`: jam bila hari ini, tanggal bila lama */
  variant?: "relative" | "smart";
  className?: string;
}) {
  return (
    <time
      dateTime={toIsoString(value)}
      title={formatDateTime(value)}
      className={cn("text-caption text-muted-foreground", className)}
      suppressHydrationWarning
    >
      {variant === "smart" ? formatSmartTimestamp(value) : formatRelative(value)}
    </time>
  );
}
