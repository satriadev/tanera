"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/Skeleton";
import type { MarketplaceMapItem } from "../types";

const DynamicMarketplaceMap = dynamic(
  () => import("./MarketplaceMap").then((mod) => mod.MarketplaceMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface-muted p-4 sm:h-[540px]">
        <Skeleton className="h-full w-full rounded-md" />
      </div>
    ),
  },
);

export function MarketplaceMapWrapper({
  items,
  userLocation,
  radiusKm,
}: {
  items: MarketplaceMapItem[];
  userLocation: { lat: number; lng: number };
  radiusKm: number;
}) {
  return (
    <DynamicMarketplaceMap
      items={items}
      userLocation={userLocation}
      radiusKm={radiusKm}
    />
  );
}
