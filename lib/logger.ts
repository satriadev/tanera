import { serverEnv } from "@/lib/config/env";

/**
 * Pencatatan log. Jangan memakai `console.log` di kode produk.
 *
 * Alasan: `console.log` tidak punya tingkat, tidak punya konteks terstruktur,
 * dan tidak dapat dimatikan per lingkungan. Di produksi, log terstruktur
 * yang dapat dicari jauh lebih berguna daripada untaian teks.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;

type Context = Record<string, unknown>;

function threshold(): number {
  // Di klien, selalu `warn` ke atas — log pengembangan tidak perlu
  // sampai ke konsol pengguna.
  if (typeof window !== "undefined") return LEVELS.warn;
  return LEVELS[serverEnv.LOG_LEVEL as Level] ?? LEVELS.info;
}

function emit(level: Level, message: string, context?: Context) {
  if (LEVELS[level] < threshold()) return;

  const payload = { level, message, time: new Date().toISOString(), ...context };
  const line = JSON.stringify(payload);

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const logger = {
  debug: (message: string, context?: Context) => emit("debug", message, context),
  info: (message: string, context?: Context) => emit("info", message, context),
  warn: (message: string, context?: Context) => emit("warn", message, context),
  error: (message: string, context?: Context) => emit("error", message, context),
};
