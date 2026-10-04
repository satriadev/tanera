import { Suspense } from "react";
import Link from "next/link";
import { Sprout, Warehouse } from "lucide-react";

import { listMyInventory } from "@/features/inventory/server/queries";
import { InventoryList } from "@/features/inventory";
import { ListSkeleton } from "@/components/shared/Skeletons";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata = {
  title: "Inventaris Barter — Kebunku | Tanera",
  description:
    "Kelola barang inventaris yang dapat digunakan untuk transaksi barter di Tanera.",
};

async function InventarisContent({ userId }: { userId: string }) {
  let items;
  let error: string | undefined;

  try {
    items = await listMyInventory(userId);
  } catch {
    error = "Gagal memuat data inventaris";
  }

  return <InventoryList items={items} error={error} />;
}

export default async function InventarisPage() {
  const user = await requireOnboardedPage("/panen/inventaris");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-h2">Kebunku</h1>
      </div>

      <Tabs defaultValue="inventaris">
        <TabsList className="mb-6">
          <TabsTrigger value="panen" asChild>
            <Link href="/panen">
              <Sprout className="size-4" aria-hidden="true" />
              Panen
            </Link>
          </TabsTrigger>
          <TabsTrigger value="inventaris">
            <Warehouse className="size-4" aria-hidden="true" />
            Inventaris
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventaris">
          <Suspense fallback={<ListSkeleton count={4} />}>
            <InventarisContent userId={user.id} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
