import { globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * Aturan tambahan di bawah memaksakan batas arsitektur yang dijelaskan di
 * SPEC.md §6.3. Tanpa ini, batas modul hanya kesepakatan lisan.
 */
const eslintConfig = [
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "node_modules/**",
    "types/database.ts", // dibuat otomatis
  ]),
  ...nextCoreWebVitals,
  ...nextTypescript,

  {
    rules: {
      /* --- Batas modul ------------------------------------------------- */
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/*/*"],
              message:
                "Impor dari kontrak publik fitur (@/features/<nama>), bukan dari dalamnya. Lihat SPEC.md §6.2.",
            },
            {
              group: ["@/lib/supabase/admin"],
              message:
                "Klien service-role melewati RLS. Hanya boleh dipakai di app/api/cron/* dan app/api/webhooks/*.",
            },
          ],
        },
      ],

      /* --- Kebiasaan yang dilarang di seluruh kode -------------------- */
      "no-console": ["error", { allow: ["error", "warn", "info"] }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-expect-error": "allow-with-description" },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      eqeqeq: ["error", "always", { null: "ignore" }],
      "prefer-const": "error",
    },
  },

  /* --- Pengecualian: lapisan konfigurasi boleh membaca process.env ---- */
  {
    files: ["lib/config/env.ts", "lib/config/site.ts", "next.config.ts"],
    rules: { "no-restricted-properties": "off" },
  },

  /* --- Kontrak publik fitur: pengecualian untuk kode server di app/ ------
   * `server/queries.ts` diawali `import "server-only"`, jadi tidak boleh
   * melewati `index.ts` (barrel-nya aman untuk Client Component). Halaman,
   * Server Action, dan Route Handler di `app/` boleh mengimpor queries fitur
   * langsung; sisanya tetap memakai `@/features/<nama>` (SPEC.md §6.3). */
  {
    files: ["app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/features/[^/]+/(?!server/queries$)",
              message:
                "Impor dari kontrak publik fitur (@/features/<nama>), bukan dari dalamnya. `@/features/<nama>/server/queries` adalah satu-satunya pengecualian untuk kode server. Lihat SPEC.md §6.2.",
            },
          ],
        },
      ],
    },
  },

  /* --- Pengecualian: hanya cron & webhook boleh memakai klien admin --- */
  {
    files: ["app/api/cron/**/*.ts", "app/api/webhooks/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/features/[^/]+/(?!server/queries$)",
              message:
                "Impor dari kontrak publik fitur (@/features/<nama>), bukan dari dalamnya.",
            },
          ],
        },
      ],
    },
  },

  /* --- Pengecualian: logger adalah pembungkus console yang sah -------- */
  {
    files: ["lib/logger.ts"],
    rules: { "no-console": "off" },
  },

  /* --- Pengecualian: primitif shadcn dibuat generator ----------------- */
  {
    files: ["components/ui/**/*.tsx"],
    rules: { "@typescript-eslint/consistent-type-imports": "off" },
  },
];

export default eslintConfig;
