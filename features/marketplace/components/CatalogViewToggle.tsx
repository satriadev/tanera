"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid, Map } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Pengalih tampilan antara Daftar (/jelajah) dan Peta (/jelajah/peta).
 * Mempertahankan parameter filter URL saat berpindah (Fase 6.4).
 */
export function CatalogViewToggle() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isMap = pathname.includes("/peta");
  const query = searchParams.toString();
  const listHref = query ? `/jelajah?${query}` : "/jelajah";
  const mapHref = query ? `/jelajah/peta?${query}` : "/jelajah/peta";

  return (
    <div
      role="group"
      aria-label="Pilih tampilan katalog"
      className="inline-flex items-center rounded-md border border-border bg-surface-muted p-1"
    >
      <Link
        href={listHref}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-caption font-medium transition-colors",
          !isMap
            ? "shadow-xs bg-surface font-semibold text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        aria-current={!isMap ? "page" : undefined}
      >
        <LayoutGrid className="size-3.5" aria-hidden="true" />
        <span>Daftar</span>
      </Link>

      <Link
        href={mapHref}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-caption font-medium transition-colors",
          isMap
            ? "shadow-xs bg-surface font-semibold text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        aria-current={isMap ? "page" : undefined}
      >
        <Map className="size-3.5" aria-hidden="true" />
        <span>Peta</span>
      </Link>
    </div>
  );
}
