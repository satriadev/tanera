import { Sprout } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ListingCard } from "./ListingCard";
import type { OwnListing } from "../types";

export function ListingList({
  listings,
  error,
}: {
  listings?: OwnListing[];
  error?: string;
}) {
  if (error) {
    return <ErrorState title="Gagal memuat panen" code="UNKNOWN" />;
  }

  if (!listings?.length) {
    return (
      <EmptyState
        icon={Sprout}
        title="Belum ada panen"
        description="Tambahkan listing pertama Anda agar tetangga bisa melihat hasil panen Anda."
        action={{ label: "Tambah Panen", href: "/panen/baru" }}
      />
    );
  }

  return (
    <div
      className="flex flex-col gap-3"
      role="list"
      aria-label="Daftar listing panen Anda"
    >
      {listings.map((listing) => (
        <div key={listing.id} role="listitem">
          <ListingCard listing={listing} />
        </div>
      ))}
    </div>
  );
}
