import { Suspense } from "react";
import type { Metadata } from "next";

import { MapPin } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListingGridSkeleton } from "@/components/shared/Skeletons";
import {
  getNearbyListings,
  listCategories,
  parseMarketplaceParams,
  MarketplaceFilters,
  CatalogGrid,
  CatalogViewToggle,
} from "@/features/marketplace";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Jelajah Panen | Tanera",
  description:
    "Temukan hasil panen segar, sayuran organik, dan bahan pangan lokal dari tetangga di sekitarmu.",
};

export default async function JelajahPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage("/jelajah");

  const resolvedParams = await props.searchParams;
  const parsedParams = parseMarketplaceParams(resolvedParams);

  const [categories, { items, total, origin }] = await Promise.all([
    listCategories(),
    getNearbyListings(parsedParams),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Jelajah Panen"
        description="Temukan hasil panen segar dan bibit pangan dari tetangga di sekitarmu."
        action={<CatalogViewToggle />}
      />

      {/* Filter and search bar */}
      <MarketplaceFilters currentParams={parsedParams} categories={categories} />

      {/* Listings Grid */}
      <Suspense fallback={<ListingGridSkeleton count={8} />}>
        {origin ? (
          <CatalogGrid listings={items} total={total} params={parsedParams} />
        ) : (
          <EmptyState
            icon={MapPin}
            title="Lokasi Anda belum diatur"
            description="Katalog menampilkan panen di sekitar titik lokasi Anda. Atur lokasi terlebih dahulu."
            action={{ label: "Atur Lokasi", href: "/pengaturan/lokasi" }}
          />
        )}
      </Suspense>
    </div>
  );
}
