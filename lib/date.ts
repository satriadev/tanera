import { format, formatDistanceToNowStrict, isSameDay, subDays } from "date-fns";
import { id } from "date-fns/locale";

import { siteConfig } from "@/lib/config/site";

/**
 * Pemformatan tanggal. Jangan memakai `toLocaleDateString()` di komponen —
 * pakai pembantu di berkas ini, atau komponen `<RelativeTime />`.
 *
 * Semua jam ditampilkan dalam zona aplikasi (WIB), bukan zona mesin. Tanpa
 * ini server di Vercel (UTC) menampilkan jam 7 jam lebih awal, dan browser
 * di WITA/WIT berbeda dari HTML server sehingga hidrasi tidak cocok.
 */

export const APP_TIME_ZONE = siteConfig.timeZone;

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

const appZoneParts = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/**
 * Jam dinding WIB dari sebuah instan, dikemas sebagai `Date` lokal agar bisa
 * diformat date-fns. Hanya untuk ditampilkan — jangan dipakai menghitung
 * selisih waktu atau dikirim kembali ke server.
 */
export function toAppZone(value: Date | string | number): Date {
  const parts = Object.fromEntries(
    appZoneParts.formatToParts(toDate(value)).map((p) => [p.type, p.value]),
  );
  return new Date(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
}

/** `"2 jam lalu"`, `"3 hari lalu"` */
export function formatRelative(value: Date | string | number): string {
  return formatDistanceToNowStrict(toDate(value), { addSuffix: true, locale: id });
}

/** `"2 Okt 2026"` */
export function formatDate(value: Date | string | number): string {
  return format(toAppZone(value), "d MMM yyyy", { locale: id });
}

/** `"2 Okt 2026, 14:05"` */
export function formatDateTime(value: Date | string | number): string {
  return format(toAppZone(value), "d MMM yyyy, HH:mm", { locale: id });
}

/** `"14:05"` */
export function formatTime(value: Date | string | number): string {
  return format(toAppZone(value), "HH:mm", { locale: id });
}

/** Kunci hari kalender WIB, mis. untuk pemisah tanggal: `"2026-10-04"`. */
export function appDayKey(value: Date | string | number): string {
  return format(toAppZone(value), "yyyy-MM-dd");
}

/**
 * Untuk daftar obrolan dan jejak peristiwa: jam bila hari ini, `Kemarin`
 * bila kemarin, tanggal bila lebih lama. Lebih mudah dibaca daripada
 * "17 jam lalu" yang menuntut pembaca berhitung.
 */
export function formatSmartTimestamp(value: Date | string | number): string {
  const date = toDate(value);
  const day = toAppZone(date);
  const today = toAppZone(new Date());
  if (isSameDay(day, today)) return formatTime(date);
  if (isSameDay(day, subDays(today, 1))) return `Kemarin ${formatTime(date)}`;
  return formatDateTime(date);
}

/** Atribut `dateTime` untuk elemen `<time>`. */
export function toIsoString(value: Date | string | number): string {
  return toDate(value).toISOString();
}
