import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Banknote, PackageX, Sprout } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { BarterComposer, getBarterComposer } from "@/features/barter";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Ajukan Barter",
  robots: { index: false },
};

/**
 * Komposer barter — MKT-09, SPEC.md §4.4. Tanpa `?listing=<id>` halaman ini
 * tidak punya arti dan mengalihkan ke `/jelajah`.
 */
export default async function NewBarterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage();
  const { listing } = await searchParams;
  if (typeof listing !== "string" || listing.length === 0) redirect("/jelajah");

  const result = await getBarterComposer(listing);
  if (result.status === "not_found") notFound();

  if (result.status !== "ready") {
    const copy = {
      own_listing: {
        icon: Sprout,
        title: "Ini panen milik Anda",
        description:
          "Anda tidak dapat membarter barang sendiri. Kelola listing ini dari Kebunku.",
        action: { label: "Buka Kebunku", href: "/panen" },
      },
      not_barterable: {
        icon: Banknote,
        title: "Barang ini hanya dijual",
        description:
          "Pemiliknya tidak membuka barter untuk barang ini. Anda tetap dapat membelinya.",
        action: { label: "Lihat Barang", href: `/jelajah/${listing}` },
      },
      unavailable: {
        icon: PackageX,
        title: "Barang ini sedang tidak tersedia",
        description:
          "Listing dijeda atau stoknya habis. Coba lihat panen lain di sekitar Anda.",
        action: { label: "Jelajahi Panen", href: "/jelajah" },
      },
    }[result.status];
    return (
      <EmptyState
        icon={copy.icon}
        title={copy.title}
        description={copy.description}
        action={copy.action}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajukan Barter"
        description={`Tukar barang dari inventaris Anda dengan ${result.data.listing.title} milik ${result.data.supplier.fullName}. Nilai kedua sisi dihitung dari harga acuan, bukan tebakan.`}
      />
      <BarterComposer data={result.data} />
    </div>
  );
}
