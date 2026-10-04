import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

/**
 * Skeleton harus berbentuk sama dengan hasil akhirnya — bukan pemutar di
 * tengah layar, bukan kotak abu-abu seragam (SPEC.md §7.6).
 *
 * Saat membuat komponen baru yang memuat data, tambahkan skeleton-nya di
 * sini berpasangan dengan komponen nyatanya.
 */

/** Pasangan untuk kartu listing di katalog. */
export function ListingCardSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <Skeleton className="aspect-[4/3] w-full rounded-md" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
      <div className="flex items-center gap-2 pt-1">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <ListingCardSkeleton key={index} />
      ))}
    </div>
  );
}

/** Pasangan untuk baris daftar (transaksi, obrolan, inventaris). */
export function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
      <Skeleton className="size-12 shrink-0 rounded-md" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-9 w-20 rounded-md" />
    </div>
  );
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, index) => (
        <ListRowSkeleton key={index} />
      ))}
    </div>
  );
}

/** Pasangan untuk kartu kiriman forum. */
export function ForumPostSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <Skeleton className="h-5 w-20 rounded-sm" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-2/3" />
      <div className="flex items-center gap-3 pt-1">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
  );
}

export function ForumFeedSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, index) => (
        <ForumPostSkeleton key={index} />
      ))}
    </div>
  );
}

/** Pasangan untuk blok teks (deskripsi, isi kiriman). */
export function TextBlockSkeleton({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={cn("h-4", index === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

/** Pasangan untuk ruang obrolan: kepala, gelembung bergantian, komposer. */
export function ChatRoomSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </div>
      </div>
      <div className="space-y-3">
        {[60, 40, 72, 48, 56].map((width, index) => (
          <div
            key={index}
            className={cn("flex", index % 2 === 0 ? "justify-start" : "justify-end")}
          >
            <Skeleton className="h-12 rounded-lg" style={{ width: `${width}%` }} />
          </div>
        ))}
      </div>
      <Skeleton className="h-control w-full rounded-md" />
    </div>
  );
}

/** Pasangan untuk halaman detail transaksi: dua kolom di layar lebar. */
export function TransactionDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-5 w-24 rounded-sm" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

/** Pasangan untuk dokumen kesepakatan: kepala dokumen, tabel, blok tanda tangan. */
export function DocumentSkeleton() {
  return (
    <div className="space-y-6 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="space-y-2">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <TextBlockSkeleton lines={4} />
      <Skeleton className="h-32 w-full rounded-md" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-24 w-full rounded-md" />
        <Skeleton className="h-24 w-full rounded-md" />
      </div>
    </div>
  );
}
