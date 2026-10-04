import { Sprout } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { MarketplaceCard } from "./MarketplaceCard";
import type { ListingSummary, MarketplaceSearchParams } from "../types";

export function CatalogGrid({
  listings,
  total,
  params,
}: {
  listings: ListingSummary[];
  total: number;
  params: MarketplaceSearchParams;
}) {
  if (listings.length === 0) {
    return (
      <EmptyState
        icon={Sprout}
        title="Belum ada panen di sekitarmu"
        description={`Radius jelajahmu saat ini ${params.radiusKm} km. Coba perluas radius hingga 25 km untuk menemukan panen segar dari tetangga sekitar.`}
        action={{
          label: "Perluas Radius ke 25 km",
          href: `/jelajah?radius=25`,
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-caption text-muted-foreground">
        <span>
          Menampilkan <strong className="text-foreground">{listings.length}</strong> dari{" "}
          <strong className="text-foreground">{total}</strong> panen tersedia dalam radius{" "}
          <strong className="text-primary">{params.radiusKm} km</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {listings.map((listing) => (
          <MarketplaceCard key={listing.id} listing={listing} />
        ))}
      </div>
    </div>
  );
}
