import { Skeleton } from "@/components/ui/Skeleton";

export default function ForumBaruLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header skeleton */}
      <div className="space-y-4">
        <Skeleton className="h-5 w-36" />
        <div className="flex items-start gap-3">
          <Skeleton className="size-10 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
      </div>

      {/* Panduan */}
      <Skeleton className="h-12 w-full rounded-lg" />

      {/* Form skeleton */}
      <div className="space-y-6 rounded-lg border border-border bg-surface p-5 sm:p-6">
        {/* Kind selector */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>

        {/* Body */}
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-40 w-full rounded-md" />
        </div>

        {/* Category */}
        <div className="space-y-1.5">
          <Skeleton className="w-18 h-4" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Skeleton className="h-9 w-20 rounded-md" />
          <Skeleton className="h-9 w-36 rounded-md" />
        </div>
      </div>
    </div>
  );
}
