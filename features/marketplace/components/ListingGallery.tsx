"use client";

import * as React from "react";
import { ImageSlot } from "@/components/shared/ImageSlot";
import { publicStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";
import { cn } from "@/lib/utils";

export function ListingGallery({
  title,
  images,
}: {
  title: string;
  images: { id: string; storagePath: string; sortOrder: number }[];
}) {
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  const activeImage = publicStorageUrl(
    STORAGE_BUCKETS.listingImages,
    images[selectedIndex]?.storagePath,
  );

  return (
    <div className="space-y-3">
      {/* Gambar Utama */}
      <div className="overflow-hidden rounded-lg border border-border bg-surface-muted">
        <ImageSlot
          image={{
            src: activeImage,
            alt: `${title} - foto ${selectedIndex + 1}`,
          }}
          ratio="4/3"
          showHint={false}
          className="h-full w-full object-cover"
        />
      </div>

      {/* Thumbnail Bar bila terdapat lebih dari 1 gambar */}
      {images.length > 1 && (
        <div
          role="tablist"
          aria-label="Pilihan foto panen"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={selectedIndex === idx}
              aria-label={`Lihat foto ${idx + 1}`}
              onClick={() => setSelectedIndex(idx)}
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-md border transition-all focus:outline-none focus:ring-2 focus:ring-ring",
                selectedIndex === idx
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border opacity-70 hover:opacity-100",
              )}
            >
              <ImageSlot
                image={{
                  src: publicStorageUrl(STORAGE_BUCKETS.listingImages, img.storagePath),
                  alt: `${title} thumbnail ${idx + 1}`,
                }}
                ratio="1/1"
                showHint={false}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
