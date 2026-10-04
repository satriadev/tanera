import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  ThreadFilters,
  ThreadList,
  listThreads,
  threadFilterSchema,
} from "@/features/chat";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Pesan",
  robots: { index: false },
};

export default async function ChatListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage();
  const { peran } = threadFilterSchema.parse(await searchParams);
  const threads = await listThreads(peran);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pesan"
        description="Ruang negosiasi dengan tetangga. Satu ruang untuk satu barang, tempat detail disepakati sebelum dokumen kesepakatan dibuat."
      />

      <ThreadFilters active={peran} />

      {threads.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title={
            peran === "jual"
              ? "Belum ada yang menanyakan panen Anda"
              : "Belum ada obrolan"
          }
          description={
            peran === "jual"
              ? "Obrolan muncul di sini saat tetangga bertanya, membeli, atau menawarkan barter untuk panen Anda."
              : "Buka panen di sekitar Anda lalu tekan Tanya Supplier, Beli, atau Ajukan Barter."
          }
          action={{ label: "Jelajahi Panen", href: "/jelajah" }}
        />
      ) : (
        <ThreadList threads={threads} />
      )}
    </div>
  );
}
