import { getCategories, ListingForm } from "@/features/listing";
import { ErrorState } from "@/components/shared/ErrorState";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Tambah Panen",
  description:
    "Tambahkan listing panen baru untuk dijual atau dibarter dengan tetangga di Tanera.",
};

export default async function TambahPanenPage() {
  const user = await requireOnboardedPage("/panen/baru");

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
        <h1 className="text-h2">Tambah Panen</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Isi detail listing untuk mulai menjual atau membarter hasil panen Anda.
        </p>
      </div>

      <ListingForm
        userId={user.id}
        trustScore={user.trustScore}
        categories={categoriesResult.data}
      />
    </div>
  );
}
