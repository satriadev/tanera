"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  MoreVertical,
  Pencil,
  PauseCircle,
  PlayCircle,
  Archive,
  PauseIcon,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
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
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { publicStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";
import { setListingStatus } from "../server/actions";
import type { OwnListing } from "../types";

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    tone: "default" | "success" | "warning" | "danger" | "primary";
    icon: React.ReactNode;
  }
> = {
  draft: {
    label: "Draf",
    tone: "default",
    icon: <Clock className="size-3" aria-hidden="true" />,
  },
  active: {
    label: "Aktif",
    tone: "success",
    icon: <CheckCircle className="size-3" aria-hidden="true" />,
  },
  paused: {
    label: "Dijeda",
    tone: "warning",
    icon: <PauseIcon className="size-3" aria-hidden="true" />,
  },
  sold_out: {
    label: "Habis",
    tone: "danger",
    icon: <XCircle className="size-3" aria-hidden="true" />,
  },
  archived: {
    label: "Diarsipkan",
    tone: "default",
    icon: <Archive className="size-3" aria-hidden="true" />,
  },
};

export function ListingCard({ listing }: { listing: OwnListing }) {
  const [isPending, startTransition] = useTransition();
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const statusCfg = STATUS_CONFIG[listing.status] ?? STATUS_CONFIG.draft;

  function handleStatus(newStatus: "paused" | "active" | "archived") {
    startTransition(async () => {
      const result = await setListingStatus(listing.id, newStatus);
      if (result.ok) {
        const messages = {
          paused: "Panen dijeda",
          active: "Panen dilanjutkan",
          archived: "Panen diarsipkan",
        };
        toast.success(messages[newStatus]);
      } else {
        toast.error(result.message);
      }
    });
  }

  const canPause = listing.status === "active";
  const canResume = listing.status === "paused";
  const canEdit = listing.status !== "archived";
  const canArchive = listing.status !== "archived" && listing.status !== "sold_out";

  return (
    <article
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-shadow hover:border-border-strong hover:shadow-sm sm:flex-row"
      aria-label={listing.title}
    >
      {/* Foto */}
      <div className="w-full shrink-0 sm:w-32 md:w-40">
        <ImageSlot
          image={{
            src: publicStorageUrl(
              STORAGE_BUCKETS.listingImages,
              listing.images[0]?.storagePath,
            ),
            alt: listing.title,
          }}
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
            <TradeModeLabel mode={listing.tradeMode} />
            <Badge tone={statusCfg.tone}>
              {statusCfg.icon}
              {statusCfg.label}
            </Badge>
          </div>

          {/* Menu aksi */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="size-8 shrink-0 p-0"
                aria-label={`Aksi untuk ${listing.title}`}
                disabled={isPending}
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && (
                <DropdownMenuItem asChild>
                  <Link
                    href={`/panen/${listing.id}/ubah`}
                    className="flex items-center gap-2"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    Ubah listing
                  </Link>
                </DropdownMenuItem>
              )}
              {canPause && (
                <DropdownMenuItem
                  onClick={() => handleStatus("paused")}
                  disabled={isPending}
                  className="flex items-center gap-2"
                >
                  <PauseCircle className="size-4" aria-hidden="true" />
                  Jeda listing
                </DropdownMenuItem>
              )}
              {canResume && (
                <DropdownMenuItem
                  onClick={() => handleStatus("active")}
                  disabled={isPending}
                  className="flex items-center gap-2"
                >
                  <PlayCircle className="size-4" aria-hidden="true" />
                  Lanjutkan listing
                </DropdownMenuItem>
              )}
              {canArchive && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setShowArchiveConfirm(true)}
                    disabled={isPending}
                    className="flex items-center gap-2 text-danger focus:text-danger"
                  >
                    <Archive className="size-4" aria-hidden="true" />
                    Arsipkan listing
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h3 className="line-clamp-2 text-body-strong">{listing.title}</h3>

        <div className="flex flex-wrap items-center gap-3 text-caption text-muted-foreground">
          <Quantity value={listing.quantityAvailable} unit={listing.unit} />
          {listing.pricePerUnit !== null ? (
            <Money amount={listing.pricePerUnit} unit={listing.unit} />
          ) : (
            <span>Dibuka untuk barter</span>
          )}
        </div>
      </div>

      {/* Dialog konfirmasi arsip (inline) */}
      {showArchiveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-dialog-title"
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 shadow-md">
            <h2 id="archive-dialog-title" className="mb-2 text-h3">
              Arsipkan listing?
            </h2>
            <p className="mb-6 text-body text-muted-foreground">
              Listing yang diarsipkan tidak dapat dilihat pembeli dan tidak bisa
              dikembalikan ke aktif.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setShowArchiveConfirm(false)}>
                Batal
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setShowArchiveConfirm(false);
                  handleStatus("archived");
                }}
                disabled={isPending}
              >
                <Archive className="size-4" aria-hidden="true" />
                Arsipkan
              </Button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
