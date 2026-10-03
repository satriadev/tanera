import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Area teks. State-nya sama persis dengan `<Input>` agar formulir terlihat
 * seragam — lihat komentar di components/ui/input.tsx.
 */
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid, readOnly, ...props }, ref) => (
    <textarea
      ref={ref}
      readOnly={readOnly}
      aria-invalid={invalid || undefined}
      suppressHydrationWarning
      className={cn(
        "min-h-24 w-full rounded-md border bg-surface px-3 py-2 text-body transition-colors",
        "placeholder:text-stone-400",
        "focus-visible:outline-none",
        "border-input hover:border-border-strong",
        "focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20",
        invalid && [
          "border-danger hover:border-danger",
          "focus-visible:border-danger focus-visible:ring-danger/20",
        ],
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70",
        readOnly && "bg-surface-muted",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export { Textarea };
