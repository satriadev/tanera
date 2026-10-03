import Link from "next/link";
import { Plus, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function ForumHeader() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-primary">
            <MessagesSquare className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Forum Komunitas
          </h1>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Ruang warga prosumer berbagi tips budidaya pekarangan, tanya kendala hama, dan
          berdiskusi.
        </p>
      </div>

      <div className="shrink-0">
        <Button
          asChild
          variant="primary"
          className="w-full gap-2 font-semibold shadow-sm sm:w-auto"
        >
          <Link href="/forum/baru">
            <Plus className="size-4" aria-hidden="true" />
            <span>Buat Kiriman</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
