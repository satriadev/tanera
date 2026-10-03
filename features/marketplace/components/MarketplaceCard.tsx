import Link from "next/link";

import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { UserChip } from "@/components/shared/UserChip";
import { Distance } from "@/components/shared/Distance";
import { publicStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";
import type { ListingSummary } from "../types";

/**
 * Kartu panen untuk katalog jelajah (SPEC.md §7.6 & §7.7).
 * Berupa tautan utuh (<a>) tanpa div onClick, mendukung navigasi keyboard.
 */
export function MarketplaceCard({ listing }: { listing: ListingSummary }) {
  return (
    <Link
      href={`/jelajah/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-all duration-150 hover:border-border-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`${listing.title} dari ${listing.supplierName}`}
    >
      {/* Gambar panen */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        <ImageSlot
          image={{
            src: publicStorageUrl(STORAGE_BUCKETS.listingImages, listing.imagePath),
            alt: listing.title,
          }}
          ratio="4/3"
          showHint={false}
          className="h-full w-full rounded-none border-0 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
        {/* Label tipe transaksi di sudut */}
        <div className="absolute left-2.5 top-2.5 z-10">
          <TradeModeLabel
            mode={listing.tradeMode}
            className="shadow-xs backdrop-blur-xs bg-surface/90"
          />
        </div>
      </div>

      {/* Konten kartu */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2">
          {/* Judul */}
          <h3 className="line-clamp-2 text-body-strong text-foreground group-hover:text-primary">
            {listing.title}
          </h3>

          {/* Harga dan Kuantitas */}
          <div className="flex flex-wrap items-baseline gap-2">
            {listing.tradeMode === "barter" ? (
              <span className="text-body font-medium text-barter">
                Dibuka untuk barter
              </span>
            ) : listing.pricePerUnit !== null ? (
              <Money
                amount={listing.pricePerUnit}
                unit={listing.unit}
                className="text-body-strong text-primary"
              />
            ) : null}

            <span className="text-caption text-muted-foreground">
              (Tersedia <Quantity value={listing.quantityAvailable} unit={listing.unit} />
              )
            </span>
          </div>
        </div>

        {/* Footer kartu: Jarak & Profil Supplier */}
        <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <UserChip
              user={{
                username: listing.supplierUsername,
                fullName: listing.supplierName,
                avatarUrl: null,
                trustScore: listing.supplierTrustScore,
              }}
              size="sm"
              linkToProfile={false}
            />

            <Distance meters={listing.distanceM} />
          </div>
        </div>
      </div>
    </Link>
  );
}
