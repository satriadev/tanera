import { notFound } from "next/navigation";

import { getOwnListing } from "@/features/listing/server/queries";
import { getCategories, canEditListing, ListingForm } from "@/features/listing";

import { ErrorState } from "@/components/shared/ErrorState";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Ubah Listing",
  description: "Perbarui detail listing panen Anda.",
};

export default async function UbahListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireOnboardedPage(`/panen/${id}/ubah`);

  // Ambil listing milik sendiri — bukan pemilik → notFound
  const listing = await getOwnListing(user.id, id);
  if (!listing) notFound();

  // Listing yang sudah diarsipkan tidak bisa diubah
  if (!canEditListing(user, listing)) notFound();

  const categoriesResult = await getCategories();
  if (!categoriesResult.ok) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <ErrorState title="Gagal memuat data" code="UNKNOWN" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-h2">Ubah Panen</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Perbarui detail listing &ldquo;{listing.title}&rdquo;.
        </p>
      </div>

      <ListingForm
        userId={user.id}
        trustScore={user.trustScore}
        categories={categoriesResult.data}
        initialData={listing}
      />
    </div>
  );
}
