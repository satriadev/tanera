"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MoreVertical, Pencil, Trash2, Link as LinkIcon, Package } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { deleteInventoryItem } from "../server/actions";
import { LINKED_ITEM_EDIT_MESSAGE } from "../server/permissions";
import type { InventoryItem } from "../types";

export function InventoryCard({ item }: { item: InventoryItem }) {
  const [isPending, startTransition] = useTransition();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Periksa apakah item terhubung ke listing barter
  const canEdit = !item.linkedListingId;

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteInventoryItem(item.id);
      if (result.ok) {
        toast.success("Barang inventaris dihapus");
      } else {
        toast.error(result.message || "Gagal menghapus barang inventaris.");
      }
    });
  }

  return (
    <article
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-shadow hover:border-border-strong hover:shadow-sm sm:flex-row"
      aria-label={item.name}
    >
      {/* Foto */}
      <div className="w-full shrink-0 sm:w-32 md:w-40">
        <ImageSlot
          image={{ src: item.imagePath, alt: item.name }}
          ratio="4/3"
          sizes="(min-width: 640px) 160px, 100vw"
          showHint={false}
          className="h-full rounded-none border-0 border-b border-solid sm:border-b-0 sm:border-r"
        />
      </div>

      {/* Konten */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.linkedListingId ? (
              <Badge tone="primary" title={LINKED_ITEM_EDIT_MESSAGE}>
                <LinkIcon className="size-3" aria-hidden="true" />
                Dari Listing Barter
              </Badge>
            ) : (
              <Badge tone="default">
                <Package className="size-3" aria-hidden="true" />
                Inventaris Mandiri
              </Badge>
            )}
            {item.categoryName && (
              <span className="text-caption text-muted-foreground">
                {item.categoryName}
              </span>
            )}
          </div>

          {/* Menu aksi */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="size-8 shrink-0 p-0"
                aria-label={`Aksi untuk ${item.name}`}
                disabled={isPending}
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/panen/inventaris/${item.id}/ubah`}
                      className="flex items-center gap-2"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                      Ubah barang
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isPending}
                    className="flex items-center gap-2 text-danger focus:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Hapus barang
                  </DropdownMenuItem>
                </>
              ) : (
                <div className="max-w-xs p-2 text-caption text-muted-foreground">
                  {LINKED_ITEM_EDIT_MESSAGE}
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h3 className="line-clamp-2 text-body-strong">{item.name}</h3>

        <div className="flex flex-wrap items-center gap-3 text-caption text-muted-foreground">
          <Quantity value={item.quantity} unit={item.unit} />
          <div className="flex items-center gap-1">
            <span>Nilai Acuan:</span>
            <Money amount={item.referenceValuePerUnit} unit={item.unit} />
          </div>
        </div>

        {item.note && (
          <p className="line-clamp-1 text-caption italic text-muted-foreground">
            &ldquo;{item.note}&rdquo;
          </p>
        )}
      </div>

      {/* Dialog konfirmasi hapus */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 shadow-md">
            <h2 id="delete-dialog-title" className="mb-2 text-h3">
              Hapus barang inventaris?
            </h2>
            <p className="mb-6 text-body text-muted-foreground">
              Barang inventaris &ldquo;{item.name}&rdquo; akan dihapus permanen dari
              daftar inventaris Anda.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
                Batal
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  handleDelete();
                }}
                disabled={isPending}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Hapus
              </Button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
