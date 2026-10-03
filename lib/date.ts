import { format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";
import { id } from "date-fns/locale";

import { siteConfig } from "@/lib/config/site";

/**
 * Pemformatan tanggal. Jangan memakai `toLocaleDateString()` di komponen —
 * pakai pembantu di berkas ini, atau komponen `<RelativeTime />`.
 */

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

/** `"2 jam lalu"`, `"3 hari lalu"` */
export function formatRelative(value: Date | string | number): string {
  return formatDistanceToNowStrict(toDate(value), { addSuffix: true, locale: id });
}

/** `"2 Okt 2026"` */
export function formatDate(value: Date | string | number): string {
  return format(toDate(value), "d MMM yyyy", { locale: id });
}

/** `"2 Okt 2026, 14:05"` */
export function formatDateTime(value: Date | string | number): string {
  return format(toDate(value), "d MMM yyyy, HH:mm", { locale: id });
}

/** `"14:05"` */
export function formatTime(value: Date | string | number): string {
  return format(toDate(value), "HH:mm", { locale: id });
}

/**
 * Untuk daftar obrolan dan jejak peristiwa: jam bila hari ini, `Kemarin`
 * bila kemarin, tanggal bila lebih lama. Lebih mudah dibaca daripada
 * "17 jam lalu" yang menuntut pembaca berhitung.
 */
export function formatSmartTimestamp(value: Date | string | number): string {
  const date = toDate(value);
  if (isToday(date)) return formatTime(date);
  if (isYesterday(date)) return `Kemarin ${formatTime(date)}`;
  return formatDateTime(date);
}

/** Atribut `dateTime` untuk elemen `<time>`. */
export function toIsoString(value: Date | string | number): string {
  return toDate(value).toISOString();
}

export const APP_TIME_ZONE = siteConfig.timeZone;
