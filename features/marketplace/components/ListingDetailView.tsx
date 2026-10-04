import Link from "next/link";
import { ArrowLeft, Calendar, MapPin, Star } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Money } from "@/components/shared/Money";
import { ReportButton } from "@/features/moderation";
import { ALL_BADGES } from "@/features/reputation";
import type { PriceRange } from "@/components/shared/PriceEstimate";
import { Quantity } from "@/components/shared/Quantity";
import { Distance } from "@/components/shared/Distance";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { TrustScoreCompact } from "@/components/shared/TrustScore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { ListingGallery } from "./ListingGallery";
import { MarketEstimate } from "./MarketEstimate";
import { ListingActionButtons } from "./ListingActionButtons";
import type { MarketplaceDetail } from "../types";
import { initialsOf } from "@/lib/profile";
import { formatDate } from "@/lib/date";

export function ListingDetailView({
  listing,
  currentUserId,
  priceRange,
}: {
  listing: MarketplaceDetail;
  currentUserId: string;
  /** Rentang harga pasar kategori — null bila belum ada data. */
  priceRange: PriceRange | null;
}) {
  // `Warga Baru` sudah ditampilkan TrustScoreCompact (AUTH-09).
  const badgeNames = ALL_BADGES.filter(
    (b) => b.code !== "new_resident" && listing.supplier.badges.includes(b.code),
  ).map((b) => b.name);

  return (
    <article className="space-y-6">
      {/* Tombol Kembali */}
      <div>
        <Link
          href="/jelajah"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Kembali ke Jelajah</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Kolom Kiri: Galeri Foto (5 kolom di desktop) */}
        <div className="lg:col-span-5">
          <ListingGallery title={listing.title} images={listing.images} />
        </div>

        {/* Kolom Kanan: Detail & Aksi (7 kolom di desktop) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Header & Status */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="default">{listing.categoryName}</Badge>
              <TradeModeLabel mode={listing.tradeMode} />
            </div>

            <h1 className="text-h2 text-foreground">{listing.title}</h1>

            {/* Lokasi & Jarak */}
            <div className="flex flex-wrap items-center gap-3 text-caption text-muted-foreground">
              {listing.areaLabel && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span>{listing.areaLabel}</span>
                </span>
              )}
              <Distance meters={listing.distanceM} />
            </div>
          </div>

          {/* Harga dan Stok */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <span className="text-caption text-muted-foreground">Harga</span>
                {listing.tradeMode === "barter" ? (
                  <p className="text-h3 font-semibold text-barter">Dibuka untuk barter</p>
                ) : listing.pricePerUnit !== null ? (
                  <Money
                    amount={listing.pricePerUnit}
                    unit={listing.unit}
                    className="text-h2 font-bold text-primary"
                  />
                ) : null}
              </div>

              <div>
                <span className="text-caption text-muted-foreground">Stok Tersedia</span>
                <p className="text-body-strong">
                  <Quantity value={listing.quantityAvailable} unit={listing.unit} />
                </p>
              </div>
            </div>

            {listing.harvestDate && (
              <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-caption text-muted-foreground">
                <Calendar className="size-3.5" aria-hidden="true" />
                <span>Panen pada {formatDate(listing.harvestDate)}</span>
              </div>
            )}
          </div>

          {/* Panel Estimasi Pasar (MKT-05 Slot) */}
          <MarketEstimate
            range={priceRange}
            unit={listing.unit}
            pricePerUnit={listing.pricePerUnit}
          />

          {/* Profil Supplier & Reputasi */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <Link
                href={`/profil/${listing.supplier.username}`}
                className="group flex items-center gap-3 hover:opacity-90"
              >
                <Avatar className="size-11">
                  {listing.supplier.avatarUrl && (
                    <AvatarImage src={listing.supplier.avatarUrl} alt="" />
                  )}
                  <AvatarFallback className="bg-surface-brand text-body font-semibold text-surface-brand-foreground">
                    {initialsOf(listing.supplier.fullName)}
                  </AvatarFallback>
                </Avatar>

                <div>
                  <h4 className="text-body-strong group-hover:underline">
                    {listing.supplier.fullName}
                  </h4>
                  <div className="flex items-center gap-2">
                    <TrustScoreCompact
                      score={listing.supplier.trustScore}
                      completedTransactions={listing.supplier.completedTransactions}
                    />
                  </div>
                  {badgeNames.length > 0 ? (
                    <ul
                      className="mt-1 flex flex-wrap gap-1"
                      aria-label="Lencana penjual"
                    >
                      {badgeNames.map((name) => (
                        <li key={name}>
                          <Badge>{name}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </Link>
            </div>
          </div>

          {/* Tombol Aksi (Beli, Barter, Tanya, Ubah) */}
          <div className="pt-2">
            <ListingActionButtons listing={listing} currentUserId={currentUserId} />
            {listing.supplier.id !== currentUserId ? (
              <div className="mt-2 flex justify-end">
                <ReportButton targetType="listing" targetId={listing.id} />
              </div>
            ) : null}
          </div>

          {/* Deskripsi Panen */}
          {listing.description && (
            <div className="space-y-2 border-t border-border pt-6">
              <h3 className="text-h3">Deskripsi Panen</h3>
              <p className="whitespace-pre-line text-body text-muted-foreground">
                {listing.description}
              </p>
            </div>
          )}

          {/* Ulasan Pembeli */}
          <div className="space-y-3 border-t border-border pt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-h3">Ulasan untuk Penjual</h3>
              <span className="text-caption text-muted-foreground">
                {listing.reviews.length} ulasan
              </span>
            </div>

            {listing.reviews.length === 0 ? (
              <p className="text-caption text-muted-foreground">
                Penjual ini belum menerima ulasan.
              </p>
            ) : (
              <div className="space-y-3">
                {listing.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-body-strong">{rev.buyerName}</span>
                      <div className="flex items-center gap-1 text-warning">
                        <Star className="size-3.5 fill-current" aria-hidden="true" />
                        <span className="text-caption font-semibold">{rev.rating}/5</span>
                      </div>
                    </div>
                    {rev.comment && (
                      <p className="mt-1 text-caption text-muted-foreground">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
