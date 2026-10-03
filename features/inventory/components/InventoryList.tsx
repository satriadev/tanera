"use client";

import Link from "next/link";
import { Plus, Package } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { InventoryCard } from "./InventoryCard";
import type { InventoryItem } from "../types";

export function InventoryList({
  items,
  error,
}: {
  items?: InventoryItem[];
  error?: string;
}) {
  if (error) {
    return <ErrorState title="Gagal memuat inventaris" code="UNKNOWN" />;
  }

  if (!items) {
    return <InventoryListSkeleton />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="Belum ada barang di inventaris"
        description="Tambahkan komoditas atau hasil panen yang siap Anda gunakan untuk barter."
        action={{ label: "Tambah Barang", href: "/panen/inventaris/baru" }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-caption text-muted-foreground">
          Menampilkan {items.length} barang inventaris
        </p>
        <Button asChild size="sm">
          <Link href="/panen/inventaris/baru">
            <Plus className="size-4" aria-hidden="true" />
            Tambah Barang
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {items.map((item) => (
          <InventoryCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

function InventoryListSkeleton() {
  return (
    <div className="space-y-4" aria-label="Memuat inventaris">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex h-32 animate-pulse flex-col rounded-lg border border-border bg-surface sm:flex-row"
        >
          <div className="h-full w-full bg-surface-muted sm:w-32 md:w-40" />
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="h-4 w-24 rounded bg-surface-muted" />
            <div className="h-5 w-48 rounded bg-surface-muted" />
            <div className="h-4 w-32 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
