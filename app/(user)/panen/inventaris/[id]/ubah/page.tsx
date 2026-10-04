import { notFound } from "next/navigation";

import { getCategories } from "@/features/listing";
import { getInventoryItem } from "@/features/inventory/server/queries";
import { canEditInventoryItem, InventoryForm } from "@/features/inventory";
import { ErrorState } from "@/components/shared/ErrorState";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Ubah Barang Inventaris | Tanera",
  description: "Perbarui detail barang inventaris Anda di Tanera.",
};

export default async function UbahInventarisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireOnboardedPage(`/panen/inventaris/${id}/ubah`);

  // Ambil item inventaris milik sendiri — bukan pemilik → notFound
  const item = await getInventoryItem(user.id, id);
  if (!item) notFound();

  // Item yang terhubung listing barter tidak bisa diubah dari inventaris → notFound
  if (!canEditInventoryItem(user, item)) notFound();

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
        <h1 className="text-h2">Ubah Barang Inventaris</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Perbarui detail barang &ldquo;{item.name}&rdquo;.
        </p>
      </div>

      <InventoryForm
        userId={user.id}
        categories={categoriesResult.data}
        initialData={item}
      />
    </div>
  );
}
