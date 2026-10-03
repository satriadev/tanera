import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Penggabung kelas Tailwind. Jangan jadikan berkas ini tempat sampah —
 * utilitas bertema punya berkasnya sendiri (`lib/money.ts`, `lib/date.ts`,
 * `lib/geo.ts`).
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
