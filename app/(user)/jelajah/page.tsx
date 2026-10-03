import { Suspense } from "react";
import type { Metadata } from "next";

import { requireVerifiedPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { ListingGridSkeleton } from "@/components/shared/Skeletons";
import {
  getNearbyListings,
  listCategories,
  parseMarketplaceParams,
  MarketplaceFilters,
  CatalogGrid,
  CatalogViewToggle,
} from "@/features/marketplace";

export const metadata: Metadata = {
  title: "Jelajah Panen | Tanera",
  description:
    "Temukan hasil panen segar, sayuran organik, dan bahan pangan lokal dari tetangga di sekitarmu.",
};

export default async function JelajahPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireVerifiedPage("/jelajah");

  const resolvedParams = await props.searchParams;
  const parsedParams = parseMarketplaceParams(resolvedParams);

  const [categories, { items, total }] = await Promise.all([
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
        <CatalogGrid listings={items} total={total} params={parsedParams} />
      </Suspense>
    </div>
  );
}
