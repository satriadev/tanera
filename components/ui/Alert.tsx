import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Panel pesan — kesalahan, peringatan, keberhasilan, dan catatan netral.
 *
 * Empat nada, sesuai pemetaan makna warna di SPEC.md §7.2: merah = gagal,
 * kuning = perlu perhatian, hijau = berhasil, biru = informatif.
 *
 * Setiap nada punya IKON TETAP. Nada tidak boleh dibedakan hanya oleh warna
 * (SPEC.md §7.3), dan ikon yang berganti-ganti untuk nada yang sama membuat
 * pengguna harus membaca ulang setiap kali.
 *
 * Untuk kesalahan validasi satu field, jangan pakai komponen ini — pesannya
 * dirender `<FormField>` tepat di bawah input yang salah.
 */
const alertVariants = cva("flex items-start gap-3 rounded-lg border p-4 text-body", {
  variants: {
    tone: {
      danger: "border-danger/25 bg-danger-soft",
      warning: "border-warning/25 bg-warning-soft",
      success: "border-success/25 bg-success-soft",
      info: "border-info/25 bg-info-soft",
    },
  },
  defaultVariants: { tone: "info" },
});

const TONE_ICON: Record<NonNullable<AlertTone>, LucideIcon> = {
  danger: CircleAlert,
  warning: TriangleAlert,
  success: CircleCheck,
  info: Info,
};

const TONE_ICON_COLOR: Record<NonNullable<AlertTone>, string> = {
  danger: "text-danger",
  warning: "text-warning",
  success: "text-success",
  info: "text-info",
};

type AlertTone = VariantProps<typeof alertVariants>["tone"];

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof alertVariants> {
  /** Judul singkat. Boleh dikosongkan bila pesannya satu kalimat. */
  title?: string;
  /** Mengganti ikon bawaan nada. Pakai hanya bila benar-benar perlu. */
  icon?: LucideIcon;
}

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, tone = "info", title, icon, children, ...props }, ref) => {
    const resolvedTone = tone ?? "info";
    const Icon = icon ?? TONE_ICON[resolvedTone];

    return (
      <div
        ref={ref}
        // `alert` mengumumkan segera; nada lain cukup diumumkan sopan.
        role={resolvedTone === "danger" ? "alert" : "status"}
        className={cn(alertVariants({ tone }), className)}
        {...props}
      >
        <Icon
          className={cn("mt-0.5 size-5 shrink-0", TONE_ICON_COLOR[resolvedTone])}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          {title ? <p className="text-body-strong">{title}</p> : null}
          {children ? (
            <div className="text-sm text-muted-foreground">{children}</div>
          ) : null}
        </div>
      </div>
    );
  },
);
Alert.displayName = "Alert";

export { Alert, alertVariants };
export type { AlertTone };
