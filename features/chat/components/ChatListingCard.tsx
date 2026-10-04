import Link from "next/link";

import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";

import type { ChatListingRef } from "../types";

/**
 * Listing yang menjadi pokok obrolan — DEAL-01: satu ruang terikat satu
 * produk. Harga di sini harga etalase saat ini; harga final ada di dokumen
 * kesepakatan (BR-06).
 */
export function ChatListingCard({ listing }: { listing: ChatListingRef }) {
  return (
    <Link
      href={`/jelajah/${listing.id}`}
      className="flex gap-3 rounded-lg border border-border bg-surface p-3 transition-shadow hover:border-border-strong hover:shadow-sm"
    >
      <ImageSlot
        image={{ src: listing.imagePath, alt: listing.title }}
        ratio="1/1"
        showHint={false}
        sizes="56px"
        className="size-14 shrink-0"
      />
      <span className="min-w-0 space-y-1">
        <span className="block truncate text-sm font-medium">{listing.title}</span>
        <TradeModeLabel mode={listing.tradeMode} />
        <span className="block text-caption text-muted-foreground">
          {listing.pricePerUnit !== null ? (
            <Money
              amount={listing.pricePerUnit}
              unit={listing.unit}
              className="font-normal"
            />
          ) : (
            "Dibuka untuk barter"
          )}
        </span>
      </span>
    </Link>
  );
}
