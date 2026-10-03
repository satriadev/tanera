import { cn } from "@/lib/utils";

/**
 * Penanda muat.
 *
 * `animate-pulse` HANYA boleh dipakai di sini — tidak pernah pada elemen
 * yang sudah berisi data (SPEC.md §7.9).
 *
 * Bentuknya harus menyerupai hasil akhirnya. Skeleton berpasangan untuk
 * komponen Tanera ada di `components/shared/skeletons.tsx`.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-surface-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
