import { z } from "zod";

/**
 * Satu-satunya tempat `process.env` dibaca.
 *
 * Di tempat lain: `import { env } from "@/lib/config/env"`.
 * Menambah variabel berarti tiga langkah, semuanya wajib:
 *   1. tambah di SPEC.md §11
 *   2. tambah di .env.example
 *   3. tambah di skema di bawah
 *
 * Variabel yang baru dibutuhkan pada fase lanjut ditandai `.optional()`
 * sampai fase itu dimulai, lalu diwajibkan.
 */

const isProduction = process.env.NODE_ENV === "production";

/* ------------------------------------------------------------------------- */
/* Sisi klien — aman dikirim ke browser                                      */
/* ------------------------------------------------------------------------- */

const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_MAX_SEARCH_RADIUS_KM: z.coerce.number().int().min(1).max(50).default(25),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: z.string().optional(),
});

/* ------------------------------------------------------------------------- */
/* Sisi server — RAHASIA, tidak pernah boleh sampai ke browser               */
/* ------------------------------------------------------------------------- */

const serverSchema = z.object({
  // Supabase
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  // AI — wajib sejak M3
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),

  // Pembatasan laju — wajib sejak M3
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  // Pembayaran — wajib sejak M1
  MIDTRANS_SERVER_KEY: z.string().optional(),
  MIDTRANS_IS_PRODUCTION: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  MIDTRANS_WEBHOOK_SECRET: z.string().optional(),
  PLATFORM_SERVICE_FEE_PERCENT: z.coerce.number().min(0).max(20).default(2),

  // Cuaca
  WEATHER_PRIMARY_PROVIDER: z.enum(["bmkg", "open_meteo"]).default("bmkg"),
  BMKG_API_BASE_URL: z.string().optional(),
  OPEN_METEO_BASE_URL: z.string().default("https://api.open-meteo.com/v1"),

  // Harga pasar. `internal` = tanpa API luar, hanya tabel `price_references`
  // (diisi seed / manual). `badanpangan` butuh kunci dari Badan Pangan Nasional.
  PRICE_INDEX_PROVIDER: z.enum(["internal", "badanpangan"]).default("internal"),
  PRICE_INDEX_BASE_URL: z.string().optional(),
  PRICE_INDEX_API_KEY: z.string().optional(),

  // Peta
  MAP_TILE_URL: z.string().optional(),

  // Tugas terjadwal — wajib di produksi
  CRON_SECRET: z.string().min(32).optional(),

  // Pemantauan
  SENTRY_AUTH_TOKEN: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

/* ------------------------------------------------------------------------- */

function format(issues: z.core.$ZodIssue[]): string {
  return issues
    .map((issue) => `  · ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

/**
 * Membuang variabel yang nilainya string kosong.
 *
 * Baris `KEY=` pada .env.local menghasilkan `""`, bukan `undefined` — dan
 * `.optional()` maupun `.default()` di Zod hanya berlaku untuk `undefined`.
 * Tanpa pembersihan ini, menyalin .env.example apa adanya membuat aplikasi
 * gagal start dengan pesan yang menyesatkan (`CRON_SECRET=` kosong mengadu
 * "expected string to have >=32 characters", `PLATFORM_SERVICE_FEE_PERCENT=`
 * kosong dipaksa jadi 0 alih-alih memakai default 2).
 *
 * Artinya: variabel yang dikosongkan diperlakukan sama dengan tidak ditulis.
 */
function omitEmpty(source: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(source).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "",
    ),
  );
}

function parseClient() {
  const raw = omitEmpty({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_MAX_SEARCH_RADIUS_KM: process.env.NEXT_PUBLIC_MAX_SEARCH_RADIUS_KM,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY,
  });

  const result = clientSchema.safeParse({
    ...raw,
    NEXT_PUBLIC_SITE_URL: raw.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  });

  if (!result.success) {
    throw new Error(
      `Variabel lingkungan sisi klien tidak valid:\n${format(result.error.issues)}\n\n` +
        `Lihat SPEC.md §11.`,
    );
  }

  return result.data;
}

function parseServer() {
  const result = serverSchema.safeParse(omitEmpty(process.env));

  if (!result.success) {
    throw new Error(
      `Variabel lingkungan sisi server tidak valid:\n${format(result.error.issues)}\n\n` +
        `Lihat SPEC.md §11.`,
    );
  }

  // Di produksi, beberapa variabel yang opsional saat pengembangan
  // menjadi wajib. Lebih baik gagal saat start daripada gagal saat dipakai.
  if (isProduction) {
    const requiredInProduction = [
      "CRON_SECRET",
      "MIDTRANS_SERVER_KEY",
      "MIDTRANS_WEBHOOK_SECRET",
      "GEMINI_API_KEY",
    ] as const;

    const missing = requiredInProduction.filter((key) => !result.data[key]);
    if (missing.length > 0) {
      throw new Error(
        `Variabel lingkungan berikut wajib ada di produksi: ${missing.join(", ")}.\n` +
          `Lihat SPEC.md §11.`,
      );
    }
  }

  return result.data;
}

export const clientEnv = parseClient();

/**
 * Variabel sisi server. Mengaksesnya dari klien adalah bug — dan akan
 * melempar error, bukan mengembalikan `undefined` diam-diam.
 */
export const serverEnv = new Proxy({} as z.infer<typeof serverSchema>, {
  get(_target, prop) {
    if (typeof window !== "undefined") {
      throw new Error(
        `serverEnv.${String(prop)} dibaca dari sisi klien. ` +
          `Variabel sisi server tidak boleh sampai ke browser.`,
      );
    }
    return parsedServer()[prop as keyof z.infer<typeof serverSchema>];
  },
});

let serverCache: z.infer<typeof serverSchema> | null = null;
function parsedServer() {
  serverCache ??= parseServer();
  return serverCache;
}

/** Gabungan untuk kenyamanan impor. Gunakan `env.client` / `env.server`. */
export const env = {
  client: clientEnv,
  server: serverEnv,
  isProduction,
} as const;
