import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Input teks — mengikuti pakem.png §Input (tinggi 42 px, radius 10 px).
 *
 * Enam state, semuanya terdefinisi:
 *
 * | State    | Tampilan                                                    |
 * | -------- | ----------------------------------------------------------- |
 * | Default  | garis tepi rambut `border-input`                            |
 * | Hover    | garis tepi menguat ke `border-strong`                       |
 * | Focus    | cincin 4 px pada 20% opasitas warna brand + tepi brand      |
 * | Invalid  | tepi `danger` + cincin danger saat fokus + ikon peringatan  |
 * | Disabled | latar redup, kursor terkunci, opasitas turun                |
 * | Readonly | latar redup tanpa kesan rusak, kursor normal                |
 *
 * Ikon kiri dipakai untuk pencarian; ikon kanan untuk kunci atau peringatan.
 * Keduanya opsional dan tidak pernah menerima klik — kalau butuh aksi,
 * pakai tombol di sebelah input, bukan ikon di dalamnya.
 */

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Ikon di sebelah kiri, mis. `Search` pada kolom pencarian. */
  iconLeft?: LucideIcon;
  /** Ikon di sebelah kanan, mis. `Lock` pada field terkunci. */
  iconRight?: LucideIcon;
  /**
   * Menandai isian tidak valid. Mengaktifkan tepi dan cincin `danger`,
   * serta memasang `aria-invalid` untuk pembaca layar.
   *
   * Pesan kesalahannya sendiri dirender `<FormField>`, bukan di sini.
   */
  invalid?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      iconLeft: IconLeft,
      iconRight: IconRight,
      invalid,
      disabled,
      readOnly,
      ...props
    },
    ref,
  ) => {
    const field = (
      <input
        type={type}
        ref={ref}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={invalid || undefined}
        suppressHydrationWarning
        className={cn(
          "h-control w-full rounded-md border bg-surface px-3 text-body transition-colors",
          "placeholder:text-stone-400",
          "focus-visible:outline-none",
          // Default + hover
          "border-input hover:border-border-strong",
          // Focus: cincin 4 px 20% (pakem.png §Input)
          "focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20",
          // Invalid mengalahkan default dan hover
          invalid && [
            "border-danger hover:border-danger",
            "focus-visible:border-danger focus-visible:ring-danger/20",
          ],
          // Disabled & readonly
          "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70",
          readOnly && "bg-surface-muted",
          // Ruang untuk ikon
          IconLeft && "pl-10",
          IconRight && "pr-10",
          className,
        )}
        {...props}
      />
    );

    if (!IconLeft && !IconRight) return field;

    return (
      <div className="relative">
        {IconLeft ? (
          <IconLeft
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
        ) : null}

        {field}

        {IconRight ? (
          <IconRight
            className={cn(
              "pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2",
              invalid ? "text-danger" : "text-stone-400",
            )}
            aria-hidden="true"
          />
        ) : null}
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
