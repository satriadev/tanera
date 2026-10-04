import { PublicProfileSkeleton } from "@/features/reputation";

/** Skeleton saat profil publik sedang dimuat dari database. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 md:py-12">
      <PublicProfileSkeleton />
    </div>
  );
}
