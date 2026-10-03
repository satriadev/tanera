import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

/**
 * Pemetaan token design system Tanera → nama utilitas Tailwind.
 *
 * Nilai warna TIDAK ada di berkas ini — semuanya variabel CSS yang
 * didefinisikan di `app/globals.css`. Berkas ini hanya memberi nama.
 *
 * Menambah token berarti dua langkah: variabelnya di app/globals.css,
 * lalu pemetaannya di sini lewat `token()`.
 */

/**
 * Membungkus satu variabel warna menjadi nilai yang dimengerti Tailwind.
 *
 * Variabelnya berisi hex, jadi `var(--primary)` saja sudah cukup untuk
 * `bg-primary`. Yang tidak cukup adalah modifier opasitas: Tailwind hanya
 * dapat menyuntikkan alpha bila nilainya memuat placeholder `<alpha-value>`,
 * dan hex tidak punya tempat untuk itu. Tanpa `color-mix`, kelas seperti
 * `ring-primary/20` dan `border-danger/35` gagal TANPA pesan error — warnanya
 * sekadar muncul penuh.
 *
 * Saat tidak ada modifier, Tailwind mengganti `<alpha-value>` dengan 1,
 * sehingga `color-mix(in srgb, var(--primary) 100%, transparent)` identik
 * dengan warnanya sendiri.
 */
const token = (name: string) =>
  `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

/** Netral paling gelap pada opasitas tetap — dipakai bayangan. */
const shade = (percent: number) =>
  `color-mix(in srgb, var(--stone-900) ${percent}%, transparent)`;

export default {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./features/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-montserrat)", "Segoe UI", "system-ui", "sans-serif"],
      },

      /* --- Skala tipografi tetap berdasarkan design system --- */
      fontSize: {
        display: [
          "2.5rem", // 40px
          { lineHeight: "3rem", letterSpacing: "-0.02em", fontWeight: "700" }, // 48px
        ],
        h1: [
          "2.5rem", // 40px
          { lineHeight: "3rem", letterSpacing: "-0.02em", fontWeight: "700" },
        ],
        h2: [
          "2rem", // 32px
          { lineHeight: "2.5rem", letterSpacing: "-0.01em", fontWeight: "700" },
        ],
        h3: ["1.5rem", { lineHeight: "2rem", fontWeight: "600" }], // 24px
        body: ["1rem", { lineHeight: "1.5rem", fontWeight: "400" }], // 16px
        "body-strong": ["1rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        sm: ["0.875rem", { lineHeight: "1.25rem", fontWeight: "400" }], // 14px
        caption: ["0.875rem", { lineHeight: "1.25rem", fontWeight: "400" }],
        label: [
          "0.75rem", // 12px
          { lineHeight: "1rem", letterSpacing: "0.05em", fontWeight: "500" },
        ],
      },

      colors: {
        /* --- Skala mentah. Dipakai hemat: hanya ketika token peran
               di bawah benar-benar tidak cukup. --------------------------- */
        brand: {
          50: token("brand-50"),
          100: token("brand-100"),
          200: token("brand-200"),
          300: token("brand-300"),
          400: token("brand-400"),
          500: token("brand-500"),
          600: token("brand-600"),
          700: token("brand-700"),
          800: token("brand-800"),
          900: token("brand-900"),
        },
        stone: {
          50: token("stone-50"),
          100: token("stone-100"),
          200: token("stone-200"),
          300: token("stone-300"),
          400: token("stone-400"),
          500: token("stone-500"),
          600: token("stone-600"),
          700: token("stone-700"),
          800: token("stone-800"),
          900: token("stone-900"),
        },
        clay: {
          100: token("clay-100"),
          200: token("clay-200"),
          500: token("clay-500"),
          700: token("clay-700"),
        },

        /* --- Token peran. INI yang dipakai di kode. ------------------- */
        background: token("background"),
        foreground: token("foreground"),

        surface: {
          DEFAULT: token("surface"),
          foreground: token("surface-foreground"),
          muted: token("surface-muted"),
          "muted-foreground": token("surface-muted-foreground"),
          brand: token("surface-brand"),
          "brand-foreground": token("surface-brand-foreground"),
        },

        primary: {
          DEFAULT: token("primary"),
          foreground: token("primary-foreground"),
          hover: token("primary-hover"),
          active: token("primary-active"),
        },

        barter: {
          DEFAULT: token("barter"),
          foreground: token("barter-foreground"),
          soft: token("barter-soft"),
          strong: token("barter-strong"),
        },

        success: {
          DEFAULT: token("success"),
          foreground: token("success-foreground"),
          soft: token("success-soft"),
        },
        warning: {
          DEFAULT: token("warning"),
          foreground: token("warning-foreground"),
          soft: token("warning-soft"),
        },
        danger: {
          DEFAULT: token("danger"),
          foreground: token("danger-foreground"),
          soft: token("danger-soft"),
        },
        info: {
          DEFAULT: token("info"),
          foreground: token("info-foreground"),
          soft: token("info-soft"),
        },

        /* --- Nama yang dibutuhkan primitif shadcn/ui ------------------ */
        card: {
          DEFAULT: token("card"),
          foreground: token("card-foreground"),
        },
        popover: {
          DEFAULT: token("popover"),
          foreground: token("popover-foreground"),
        },
        muted: {
          DEFAULT: token("muted"),
          foreground: token("muted-foreground"),
        },
        accent: {
          DEFAULT: token("accent"),
          foreground: token("accent-foreground"),
        },
        secondary: {
          DEFAULT: token("secondary"),
          foreground: token("secondary-foreground"),
        },
        destructive: {
          DEFAULT: token("destructive"),
          foreground: token("destructive-foreground"),
        },

        border: {
          DEFAULT: token("border"),
          strong: token("border-strong"),
        },
        input: token("input"),
        ring: token("ring"),
      },

      /**
       * Hanya empat radius. Tidak ada rounded-xl ke atas.
       * Dasar 12 px (pakem.png): sm 8 · md 10 (tombol & input) · lg 12 (kartu).
       */
      borderRadius: {
        sm: "calc(var(--radius) - 4px)",
        md: "calc(var(--radius) - 2px)",
        lg: "var(--radius)",
      },

      /**
       * Ukuran kontrol dari pakem.png. Dipakai lewat token, bukan angka
       * sembarang di kelas — supaya tinggi tombol, input, dan tombol ikon
       * tidak pernah berbeda-beda antar halaman.
       */
      spacing: {
        // Kontrol — pakem.png
        control: "2.625rem", // 42px — tinggi input & tombol default
        "control-sm": "2.25rem", // 36px
        "control-lg": "3rem", // 48px
        "icon-btn": "2.5rem", // 40px — tombol ikon 1:1
        checkbox: "1.125rem", // 18px
        "switch-w": "2.75rem", // 44px
        "switch-h": "1.5rem", // 24px

        // Rangka aplikasi
        topbar: "4rem", // 64px
        bottomnav: "4.25rem", // 68px
        sidebar: "16rem", // 256px
      },

      /* --- Tiga tingkat elevasi. Tidak ada tingkat keempat. ----------
             Bayangan memakai `shade()`, bukan `token()`: opasitasnya
             ditetapkan di sini dan bukan sesuatu yang diubah pemakai lewat
             modifier, jadi tidak perlu placeholder `<alpha-value>`. */
      boxShadow: {
        sm: `0 1px 2px 0 ${shade(6)}`,
        md: `0 4px 12px -2px ${shade(10)}, 0 2px 4px -2px ${shade(6)}`,
        none: "none",
      },

      /* --- Lapisan tetap. Jangan pakai z-index sembarang. ----------- */
      zIndex: {
        dropdown: "30",
        sticky: "40",
        overlay: "50",
        modal: "60",
        toast: "70",
      },

      transitionDuration: {
        DEFAULT: "150ms",
      },

      maxWidth: {
        prose: "68ch",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
