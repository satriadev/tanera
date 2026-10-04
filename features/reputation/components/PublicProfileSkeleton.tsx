import { Skeleton } from "@/components/ui/Skeleton";

/** Skeleton profil publik — berbentuk sama dengan hasil akhir. */
export function PublicProfileSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <div className="rounded-lg border border-border bg-surface p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <Skeleton className="size-20 shrink-0 rounded-full md:size-24" />
          <div className="flex-1 space-y-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-5 w-16 rounded-sm" />
            </div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-full max-w-md" />
            <Skeleton className="h-4 w-3/4 max-w-sm" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-8 w-40 rounded-md" />
              <Skeleton className="h-8 w-36 rounded-md" />
            </div>
          </div>
        </div>
      </div>

      {/* Main content skeleton */}
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          {/* Trust Score skeleton */}
          <div className="rounded-lg border border-border bg-surface p-6">
            <Skeleton className="mb-4 h-6 w-32" />
            <Skeleton className="mb-4 h-16 w-24" />
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-8" />
                  </div>
                  <Skeleton className="h-1.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          </div>

          {/* Badge skeleton */}
          <div className="rounded-lg border border-border bg-surface p-6">
            <Skeleton className="mb-4 h-6 w-24" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 rounded-md" />
              ))}
            </div>
          </div>
        </div>

        {/* Reviews skeleton */}
        <div className="rounded-lg border border-border bg-surface p-6">
          <Skeleton className="mb-4 h-6 w-44" />
          <div className="space-y-6">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-16 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
