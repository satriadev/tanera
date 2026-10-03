import { ListSkeleton } from "@/components/shared/Skeletons";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Skeleton className="h-control w-full max-w-lg rounded-md" />
      <div className="flex gap-2">
        <Skeleton className="h-control-sm w-28 rounded-sm" />
        <Skeleton className="h-control-sm w-28 rounded-sm" />
        <Skeleton className="h-control-sm w-24 rounded-sm" />
      </div>
      <ListSkeleton count={4} />
    </div>
  );
}
