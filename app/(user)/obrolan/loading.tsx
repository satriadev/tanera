import { ListSkeleton } from "@/components/shared/Skeletons";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-control-sm w-20 rounded-sm" />
        <Skeleton className="h-control-sm w-28 rounded-sm" />
        <Skeleton className="h-control-sm w-28 rounded-sm" />
      </div>
      <ListSkeleton count={5} />
    </div>
  );
}
