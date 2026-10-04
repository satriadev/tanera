import { getCategories } from "@/features/listing";
import { InventoryForm } from "@/features/inventory";
import { ErrorState } from "@/components/shared/ErrorState";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Tambah Barang Inventaris | Tanera",
  description:
    "Tambahkan barang inventaris baru untuk dapat digunakan dalam transaksi barter di Tanera.",
};

export default async function TambahInventarisPage() {
  const user = await requireOnboardedPage("/panen/inventaris/baru");

  const categoriesResult = await getCategories();

  if (!categoriesResult.ok) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <ErrorState title="Gagal memuat data" code="UNKNOWN" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-h2">Tambah Barang Inventaris</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Isi detail barang yang Anda miliki agar siap digunakan untuk tawaran barter.
        </p>
      </div>

      <InventoryForm userId={user.id} categories={categoriesResult.data} />
    </div>
  );
}
