import { Sprout } from "lucide-react";

import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/**
 * Tanda Tanera. Memakai ikon `sprout` sampai ada logo sendiri — lebih baik
 * daripada wordmark yang dihias gradien.
 */
export function Logo({
  withWordmark = true,
  className,
}: {
  withWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Sprout className="size-5" aria-hidden="true" />
      </span>
      {withWordmark ? (
        <span className="text-h3 tracking-tight">{siteConfig.name}</span>
      ) : (
        <span className="sr-only">{siteConfig.name}</span>
      )}
    </span>
  );
}
