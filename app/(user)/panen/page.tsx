import { Suspense } from "react";
import Link from "next/link";
import { Warehouse } from "lucide-react";

import { listMyListings } from "@/features/listing/server/queries";
import { ListingList } from "@/features/listing";

import { ListSkeleton } from "@/components/shared/Skeletons";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Kebunku — Panen | Tanera",
  description: "Kelola listing panen dan inventaris barter Anda di Tanera.",
};

async function PanenContent({ userId }: { userId: string }) {
  let listings;
  let error: string | undefined;

  try {
    listings = await listMyListings(userId);
  } catch {
    error = "Gagal memuat data";
  }

  return <ListingList listings={listings} error={error} />;
}

export default async function PanenPage() {
  const user = await requireOnboardedPage("/panen");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-h2">Kebunku</h1>
      </div>

      <Tabs defaultValue="panen">
        <TabsList className="mb-6">
          <TabsTrigger value="panen">Panen</TabsTrigger>
          <TabsTrigger value="inventaris" asChild>
            <Link href="/panen/inventaris">
              <Warehouse className="size-4" aria-hidden="true" />
              Inventaris
            </Link>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="panen">
          <Suspense fallback={<ListSkeleton count={4} />}>
            <PanenContent userId={user.id} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
