import Image from "next/image";

import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/**
 * Tanda Tanera — berkas resmi di `public/assets/logo.png` (160 × 160).
 *
 * Satu komponen untuk semua kerangka (AppShell, header tamu, autentikasi,
 * onboarding, 404, error). Ganti berkasnya, bukan komponen ini, bila logo
 * diperbarui.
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
      {/* Nama situs dibacakan dari wordmark / teks sr-only — gambar dekoratif. */}
      <Image
        src="/assets/logo.png"
        alt=""
        width={32}
        height={32}
        priority
        className="size-8 shrink-0"
      />
      {withWordmark ? (
        <span className="text-h3 tracking-tight">{siteConfig.name}</span>
      ) : (
        <span className="sr-only">{siteConfig.name}</span>
      )}
    </span>
  );
}
