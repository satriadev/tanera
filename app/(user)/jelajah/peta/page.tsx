import type { Metadata } from "next";

import { MapPin } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  getNearbyMapListings,
  listCategories,
  parseMarketplaceParams,
  MarketplaceFilters,
  CatalogViewToggle,
  MarketplaceMapWrapper,
  MapAccessibleList,
} from "@/features/marketplace";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Peta Panen | Tanera",
  description: "Peta sebaran hasil panen segar terdekat dari tetangga di sekitar Anda.",
};

export default async function JelajahPetaPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage("/jelajah/peta");

  const resolvedParams = await props.searchParams;
  const parsedParams = parseMarketplaceParams(resolvedParams);

  const [categories, { items: mapItems, origin }] = await Promise.all([
    listCategories(),
    getNearbyMapListings(parsedParams),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Peta Sebaran Panen"
        description="Pantau sebaran titik panen terdekat dalam radius jelajah Anda. Titik lokasi telah disesuaikan demi privasi."
        action={<CatalogViewToggle />}
      />

      {/* Filter and search bar */}
      <MarketplaceFilters currentParams={parsedParams} categories={categories} />

      {origin ? (
        <>
          {/* Peta Interaktif (Fase 8.1 - 8.3). Titik pusat = titik publik
              pengguna yang sudah ter-snap ±300 m, bukan titik presisi. */}
          <MarketplaceMapWrapper
            items={mapItems}
            userLocation={{ lat: origin.lat, lng: origin.lng }}
            radiusKm={parsedParams.radiusKm}
          />

          {/* Daftar Alternatif Aksesibilitas (Fase 8.4) */}
          <MapAccessibleList items={mapItems} />
        </>
      ) : (
        <EmptyState
          icon={MapPin}
          title="Lokasi Anda belum diatur"
          description="Peta menampilkan panen di sekitar titik lokasi Anda. Atur lokasi terlebih dahulu."
          action={{ label: "Atur Lokasi", href: "/pengaturan/lokasi" }}
        />
      )}
    </div>
  );
}
