import type { Metadata } from "next";

import { requireVerifiedPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  getNearbyMapListings,
  listCategories,
  parseMarketplaceParams,
  MOCK_USER_APPROX_LOCATION,
  MarketplaceFilters,
  CatalogViewToggle,
  MarketplaceMapWrapper,
  MapAccessibleList,
} from "@/features/marketplace";

export const metadata: Metadata = {
  title: "Peta Panen | Tanera",
  description: "Peta sebaran hasil panen segar terdekat dari tetangga di sekitar Anda.",
};

export default async function JelajahPetaPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireVerifiedPage("/jelajah/peta");

  const resolvedParams = await props.searchParams;
  const parsedParams = parseMarketplaceParams(resolvedParams);

  const [categories, mapItems] = await Promise.all([
    listCategories(),
    getNearbyMapListings(parsedParams),
  ]);

  const userLocation = {
    lat: MOCK_USER_APPROX_LOCATION.lat,
    lng: MOCK_USER_APPROX_LOCATION.lng,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Peta Sebaran Panen"
        description="Pantau sebaran titik panen terdekat dalam radius jelajah Anda. Titik lokasi telah disesuaikan demi privasi."
        action={<CatalogViewToggle />}
      />

      {/* Filter and search bar */}
      <MarketplaceFilters currentParams={parsedParams} categories={categories} />

      {/* Peta Interaktif (Fase 8.1 - 8.3) */}
      <MarketplaceMapWrapper
        items={mapItems}
        userLocation={userLocation}
        radiusKm={parsedParams.radiusKm}
      />

      {/* Daftar Alternatif Aksesibilitas (Fase 8.4) */}
      <MapAccessibleList items={mapItems} />
    </div>
  );
}
