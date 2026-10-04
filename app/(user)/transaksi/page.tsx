import type { Metadata } from "next";
import { Receipt } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  TransactionFilters,
  TransactionList,
  listTransactions,
  transactionListFilterSchema,
} from "@/features/transaction";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Transaksi",
  robots: { index: false },
};

const EMPTY_COPY = {
  "perlu-tindakan": {
    title: "Tidak ada yang menunggu Anda",
    description: "Semua transaksi sedang menunggu pihak lain, atau sudah selesai.",
  },
  berjalan: {
    title: "Belum ada transaksi berjalan",
    description:
      "Transaksi muncul di sini setelah Anda membeli, menawarkan barter, atau menerima pesanan.",
  },
  selesai: {
    title: "Belum ada transaksi selesai",
    description:
      "Transaksi yang sudah diterima kedua pihak tercatat di sini beserta buku besarnya.",
  },
  dibatalkan: {
    title: "Tidak ada transaksi dibatalkan",
    description:
      "Transaksi yang dibatalkan salah satu pihak tercatat di sini beserta alasannya.",
  },
} as const;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOnboardedPage();
  const query = transactionListFilterSchema.parse(await searchParams);
  const filter = { tab: query.tab, role: query.peran, type: query.jenis };
  const { items, counts } = await listTransactions(filter);
  const empty = EMPTY_COPY[filter.tab];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaksi"
        description="Jual-beli dan barter Anda, dari negosiasi sampai barang diterima."
      />

      <TransactionFilters filter={filter} counts={counts} />

      {items.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={empty.title}
          description={empty.description}
          action={{ label: "Jelajahi Panen", href: "/jelajah" }}
          secondaryAction={{ label: "Buka Pesan", href: "/obrolan" }}
        />
      ) : (
        <TransactionList items={items} />
      )}
    </div>
  );
}
