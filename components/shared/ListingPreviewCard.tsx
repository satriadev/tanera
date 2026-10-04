import Link from "next/link";

import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { TrustScore } from "@/components/shared/TrustScore";
import { formatApproximateDistance } from "@/lib/geo";
import { cn } from "@/lib/utils";
import type { TradeMode } from "@/types/domain";

/**
 * Kartu produk ringkas.
 *
 * Dipakai di landing untuk memperlihatkan bentuk katalog yang sebenarnya.
 * Setelah `/jelajah` dikerjakan, kartu di katalog memakai komponen ini juga
 * agar keduanya tidak berbeda bentuk.
 *
 * Mengikuti bentuk kartu tunggal Tanera: rata dengan garis tepi, naik ke
 * `shadow-sm` saat hover, dan seluruh kartu adalah satu tautan — bukan
 * `<div onClick>` (SPEC.md §7.11).
 */

export type ListingPreview = {
  id: string;
  title: string;
  categoryName: string;
  unit: string;
  quantityAvailable: number;
  tradeMode: TradeMode;
  pricePerUnit: number | null;
  areaLabel: string;
  /** Kosong bila pengunjung tidak punya titik (mis. landing tanpa sesi). */
  distanceM: number | null;
  supplierName: string;
  supplierTrustScore: number;
  /**
   * Foto panen. Path di `/public` maupun URL absolut dari Supabase Storage
   * sama-sama sah — lihat `components/shared/ImageSlot.tsx`. Kosong = tampilkan
   * tempat kosong.
   */
  imagePath?: string | null;
};

export function ListingPreviewCard({
  listing,
  href,
  className,
}: {
  listing: ListingPreview;
  /** `null` = pratinjau, tidak dapat diklik (mis. di formulir listing). */
  href?: string | null;
  className?: string;
}) {
  const body = (
    <>
      {/* Foto panen. Kotak penanda muncul selama `imagePath` masih kosong —
          lihat components/shared/ImageSlot.tsx. */}
      <ImageSlot
        image={{ src: listing.imagePath ?? null, alt: listing.title }}
        ratio="4/3"
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        showHint={false}
        className="rounded-none border-0 border-b border-solid"
      />

      <div className="flex flex-1 flex-col gap-2 p-4">
        <TradeModeLabel mode={listing.tradeMode} />

        <h3 className="line-clamp-2 text-body-strong">{listing.title}</h3>

        <p className="text-caption text-muted-foreground">
          {listing.categoryName} · {listing.quantityAvailable} {listing.unit} tersedia
        </p>

        {listing.pricePerUnit !== null ? (
          <Money amount={listing.pricePerUnit} unit={listing.unit} />
        ) : (
          <span className="text-sm text-muted-foreground">
            {listing.tradeMode === "barter" ? "Dibuka untuk barter" : "Harga belum diisi"}
          </span>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
          <span className="min-w-0">
            <span className="block truncate text-caption">{listing.supplierName}</span>
            <span className="block truncate text-caption text-muted-foreground">
              {listing.areaLabel}
              {listing.distanceM !== null
                ? ` · ${formatApproximateDistance(listing.distanceM)}`
                : null}
            </span>
          </span>
          <TrustScore score={listing.supplierTrustScore} />
        </div>
      </div>
    </>
  );

  const cardClass = cn(
    "group flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-shadow",
    className,
  );

  if (href === null) {
    return <div className={cardClass}>{body}</div>;
  }

  return (
    <Link
      href={href ?? `/jelajah/${listing.id}`}
      className={cn(
        cardClass,
        "hover:border-border-strong hover:shadow-sm focus-visible:outline-none",
      )}
    >
      {body}
    </Link>
  );
}
