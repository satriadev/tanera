import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Tombol — mengikuti pakem.png (8 varian, 6 state).
 *
 * Varian memakai palet Tanera, bukan palet pada gambar pakem (biru/krem)
 * yang berasal dari proyek lain. Yang diambil dari pakem adalah STRUKTURNYA:
 * varian mana saja yang ada, dan state apa saja yang wajib terdefinisi.
 *
 * | Varian      | Bentuk                              | Dipakai untuk                |
 * | ----------- | ----------------------------------- | ---------------------------- |
 * | `primary`   | isian brand + bayangan halus        | satu aksi utama per tampilan |
 * | `secondary` | garis tepi 1,5 px + tint saat hover | aksi pendukung               |
 * | `barter`    | isian tanah liat lembut             | khusus jalur barter          |
 * | `ghost`     | transparan                          | aksi dalam baris, toolbar    |
 * | `success`   | garis tepi hijau lembut             | menyetujui, memverifikasi    |
 * | `danger`    | garis tepi merah lembut             | aksi destruktif              |
 * | `link`      | teks saja                           | navigasi kontekstual         |
 *
 * `success` dan `danger` sengaja BERGARIS, bukan isian penuh — aksi yang
 * berisiko tidak perlu berteriak, dan blok merah pekat di tengah formulir
 * membuat orang ragu menekan apa pun.
 *
 * Enam state: default · hover · active · focus-visible · disabled · loading.
 * `loading` otomatis menonaktifkan tombol dan mengganti ikon dengan pemutar.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md",
    "text-sm font-medium transition-colors",
    // Focus (keyboard) — ring juga dipasang global di globals.css; diulang
    // di sini agar tombol tetap benar bila dipakai di luar dokumen utama.
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: [
          "bg-primary text-primary-foreground shadow-sm",
          "hover:bg-primary-hover active:bg-primary-active active:shadow-none",
        ],
        secondary: [
          "border-[1.5px] border-primary/35 bg-surface text-primary",
          "hover:border-primary/60 hover:bg-surface-brand",
          "active:bg-brand-100",
        ],
        barter: [
          "border-[1.5px] border-clay-200 bg-barter-soft text-barter-strong",
          "hover:border-barter/50 hover:brightness-[0.97]",
          "active:brightness-95",
        ],
        ghost: [
          "text-foreground",
          "hover:bg-surface-muted active:bg-stone-200 dark:active:bg-stone-800",
        ],
        success: [
          "border-[1.5px] border-success/40 bg-surface text-success",
          "hover:border-success/70 hover:bg-success-soft",
          "active:brightness-95",
        ],
        danger: [
          "border-[1.5px] border-danger/40 bg-surface text-danger",
          "hover:border-danger/70 hover:bg-danger-soft",
          "active:brightness-95",
        ],
        link: "text-primary underline-offset-4 hover:underline active:text-primary-active",
      },
      size: {
        sm: "h-control-sm px-3",
        default: "h-control px-4",
        lg: "h-control-lg px-6",
        /** 40×40 rasio 1:1, radius 10 px — pakem.png §7. */
        icon: "size-icon-btn p-0",
        "icon-sm": "size-control-sm p-0",
      },
      /** Lebar penuh pada formulir dan lembar bawah. */
      block: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * State memuat. Menonaktifkan tombol dan menampilkan pemutar.
   *
   * Label TIDAK diganti otomatis — pakailah label progresif yang jelas
   * (`Menyimpan…`, bukan `Simpan`), karena hanya pemanggil yang tahu
   * pekerjaan apa yang sedang berjalan.
   */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      block,
      asChild = false,
      loading = false,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    // `asChild` merender elemen anak (mis. <Link>), yang tidak boleh
    // disisipi pemutar — Slot hanya menerima satu anak.
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, block, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, block, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        suppressHydrationWarning
        {...props}
      >
        {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
