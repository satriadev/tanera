import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getListingDetail,
  getPriceRange,
  ListingDetailView,
} from "@/features/marketplace";
import { requireOnboardedPage } from "@/lib/auth/guards";

export async function generateMetadata(props: {
  params: Promise<{ listingId: string }>;
}): Promise<Metadata> {
  const { listingId } = await props.params;
  const listing = await getListingDetail(listingId);

  if (!listing) {
    return {
      title: "Panen Tidak Ditemukan | Tanera",
    };
  }

  return {
    title: `${listing.title} | Tanera`,
    description:
      listing.description ||
      `Panen ${listing.title} dari ${listing.supplier.fullName} di ${listing.areaLabel || "Tanera"}.`,
  };
}

export default async function ListingDetailPage(props: {
  params: Promise<{ listingId: string }>;
}) {
  const { listingId } = await props.params;
  const user = await requireOnboardedPage(`/jelajah/${listingId}`);

  const listing = await getListingDetail(listingId, user.id);
  if (!listing) {
    notFound();
  }
  const priceRange = await getPriceRange(listing.categoryId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <ListingDetailView
        listing={listing}
        currentUserId={user.id}
        priceRange={priceRange}
      />
    </div>
  );
}
