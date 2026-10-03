import { Skeleton } from "@/components/ui/Skeleton";

export default function UlasanLoading() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      {/* Breadcrumb */}
      <Skeleton className="h-5 w-40" />

      {/* Header */}
      <div className="flex items-start gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-4 w-60" />
        </div>
      </div>

      {/* Kartu transaksi */}
      <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-start gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        </div>
        <div className="border-t border-border" />
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-20" />
            </div>
          </div>
        </div>
        <Skeleton className="h-3.5 w-36" />
      </div>

      {/* Skor kejujuran */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="space-y-1">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="flex items-center gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="size-9 rounded-sm" />
          ))}
          <Skeleton className="h-4 w-20" />
        </div>
      </div>

      {/* Skor kualitas */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        <div className="flex items-center gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="size-9 rounded-sm" />
          ))}
          <Skeleton className="h-4 w-20" />
        </div>
      </div>

      {/* Teks ulasan */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="space-y-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <Skeleton className="h-28 w-full rounded-md" />
      </div>

      {/* Peringatan */}
      <Skeleton className="h-14 w-full rounded-lg" />

      {/* Tombol */}
      <div className="flex justify-end gap-3 border-t border-border pt-4">
        <Skeleton className="h-9 w-20 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
    </div>
  );
}
