import Link from "next/link";
import { MessagesSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface EmptyForumStateProps {
  hasFilters?: boolean;
}

export function EmptyForumState({ hasFilters }: EmptyForumStateProps) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 p-8 text-center sm:p-12">
      <div className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-primary">
        <MessagesSquare className="size-6" />
      </div>

      <h3 className="mt-4 text-base font-bold text-foreground sm:text-lg">
        {hasFilters ? "Tidak ada kiriman yang cocok" : "Belum ada diskusi di forum"}
      </h3>

      <p className="mt-1.5 max-w-sm text-xs text-muted-foreground sm:text-sm">
        {hasFilters
          ? "Coba ubah filter atau kata kunci pencarian Anda untuk melihat topik diskusi lain."
          : "Mulai percakapan dengan membagikan tips bertani atau menanyakan kendala tanaman Anda."}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {hasFilters ? (
          <Button asChild variant="secondary" size="sm">
            <Link href="/forum">Reset Filter</Link>
          </Button>
        ) : null}

        <Button asChild variant="primary" size="sm" className="gap-1.5">
          <Link href="/forum/baru">
            <Plus className="size-4" />
            <span>Mulai Buat Kiriman</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
