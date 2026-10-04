import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/utils";

/**
 * Satu field form — SPEC.md §7.6.
 *
 * Label selalu di atas dan selalu terlihat (tidak ada label mengapung).
 * Field wajib ditandai teks `Wajib`, bukan tanda bintang merah.
 * Error menjelaskan cara memperbaiki, bukan `Tidak valid`.
 */
export function FormField({
  id,
  label,
  required = false,
  help,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  help?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {required ? (
          <span className="text-caption text-muted-foreground">Wajib</span>
        ) : null}
      </div>

      {children}

      {help && !error ? (
        <p id={helpId} className="text-sm text-muted-foreground">
          {help}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Pesan error tingkat form (bukan per field). */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-sm"
    >
      {message}
    </p>
  );
}
