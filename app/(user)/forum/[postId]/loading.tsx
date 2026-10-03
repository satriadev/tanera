import { Skeleton } from "@/components/ui/Skeleton";

export default function ForumPostLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_340px]">
      {/* Kolom kiri */}
      <div className="min-w-0 space-y-6">
        {/* Post header skeleton */}
        <div className="space-y-5">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-48" />
          </div>

          {/* Post card */}
          <div className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6">
            {/* Badges */}
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-md" />
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-3/4" />
            </div>

            {/* Author */}
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>

            {/* Separator */}
            <div className="border-t border-border" />

            {/* Body */}
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>

            {/* Footer */}
            <div className="flex gap-3 border-t border-border pt-4">
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-8 w-28 rounded-lg" />
            </div>
          </div>
        </div>

        {/* Comment section skeleton */}
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <Skeleton className="h-6 w-32" />

          {/* Comment box */}
          <Skeleton className="h-28 w-full rounded-xl" />

          {/* Comments */}
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2.5">
              <div className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-4/5" />
                </div>
                <div className="flex gap-2 border-t border-border pt-3">
                  <Skeleton className="h-7 w-16 rounded-md" />
                  <Skeleton className="h-7 w-16 rounded-md" />
                </div>
              </div>

              {/* Reply */}
              {i === 1 && (
                <div className="ml-10 space-y-3 rounded-xl border border-border p-4">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="space-y-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                  <Skeleton className="h-3.5 w-3/4" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Kolom kanan: sidebar */}
      <div className="space-y-4">
        {/* Ringkasan */}
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-28" />
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>

        {/* Weekly Hits */}
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <Skeleton className="h-5 w-32 border-b border-border pb-3" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <Skeleton className="size-7 shrink-0 rounded-md" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
