"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Banknote,
  Repeat,
  MessageCircle,
  Pencil,
  PauseCircle,
  PlayCircle,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { setListingStatus } from "@/features/listing";
import { startInquiry } from "../server/actions";
import { PurchaseDialog } from "./PurchaseDialog";
import type { MarketplaceDetail } from "../types";

export function ListingActionButtons({
  listing,
  currentUserId,
}: {
  listing: MarketplaceDetail;
  currentUserId: string;
}) {
  const router = useRouter();
  const [isPurchaseOpen, setIsPurchaseOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const isOwner = listing.supplier.id === currentUserId;
  const isAvailable = listing.status === "active" && listing.quantityAvailable > 0;
  const isSoldOut = listing.status === "sold_out" || listing.quantityAvailable <= 0;
  const isPaused = listing.status === "paused";

  function handleInquiry() {
    startTransition(async () => {
      const res = await startInquiry({ listingId: listing.id });
      if (res.ok) {
        router.push(res.data.redirectUrl);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleTogglePause(newStatus: "active" | "paused") {
    startTransition(async () => {
      const res = await setListingStatus(listing.id, newStatus);
      if (res.ok) {
        toast.success(
          newStatus === "active" ? "Panen diaktifkan kembali" : "Panen dijeda",
        );
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  // JIKA MILIK SENDIRI (BR-03: Tidak boleh membeli atau membarter listing sendiri)
  if (isOwner) {
    return (
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center gap-2 text-caption text-muted-foreground">
          <AlertCircle className="size-4 text-primary" aria-hidden="true" />
          <span>Ini adalah panen milik Anda di Kebunku.</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="primary" className="gap-2">
            <Link href={`/panen/${listing.id}/ubah`}>
              <Pencil className="size-4" aria-hidden="true" />
              Ubah Listing
            </Link>
          </Button>

          {listing.status === "active" && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleTogglePause("paused")}
              disabled={isPending}
              className="gap-2"
            >
              <PauseCircle className="size-4" aria-hidden="true" />
              Jeda Panen
            </Button>
          )}

          {listing.status === "paused" && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleTogglePause("active")}
              disabled={isPending}
              className="gap-2"
            >
              <PlayCircle className="size-4" aria-hidden="true" />
              Lanjutkan Panen
            </Button>
          )}
        </div>
      </div>
    );
  }

  // JIKA BUKAN AKTIF (Habis terjual / Sedang dijeda)
  if (!isAvailable) {
    return (
      <div className="rounded-lg border border-border bg-surface-muted p-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-body-strong text-foreground">
              {isSoldOut
                ? "Panen Habis Terjual"
                : isPaused
                  ? "Panen Sedang Dijeda"
                  : "Panen Tidak Tersedia"}
            </h4>
            <p className="mt-0.5 text-caption text-muted-foreground">
              {isSoldOut
                ? "Stok hasil panen ini telah habis untuk saat ini."
                : "Supplier sedang menjeda penawaran panen ini sementara waktu."}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={handleInquiry}
            disabled={isPending}
            className="shrink-0 gap-2"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Tanya Supplier
          </Button>
        </div>
      </div>
    );
  }

  // TAMPILAN SESUAI TIPE TRANSAKSI (SPEC.md §4.9)
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {/* Tombol BELI (untuk Hanya Dijual dan Bisa Keduanya) */}
        {(listing.tradeMode === "sell" || listing.tradeMode === "both") && (
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsPurchaseOpen(true)}
            className="gap-2"
          >
            <Banknote className="size-4" aria-hidden="true" />
            Beli
          </Button>
        )}

        {/* Tombol AJUKAN BARTER (untuk Hanya Barter dan Bisa Keduanya) */}
        {(listing.tradeMode === "barter" || listing.tradeMode === "both") && (
          <Button asChild variant="barter" className="gap-2">
            <Link href={`/barter/baru?listing=${listing.id}`}>
              <Repeat className="size-4" aria-hidden="true" />
              Ajukan Barter
            </Link>
          </Button>
        )}

        {/* Tombol TANYA SUPPLIER */}
        <Button
          type="button"
          variant="secondary"
          onClick={handleInquiry}
          disabled={isPending}
          className="gap-2"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          Tanya Supplier
        </Button>
      </div>

      {/* Modal Dialog Pembelian */}
      {listing.pricePerUnit !== null && (
        <PurchaseDialog
          isOpen={isPurchaseOpen}
          onClose={() => setIsPurchaseOpen(false)}
          listingId={listing.id}
          title={listing.title}
          unit={listing.unit}
          quantityAvailable={listing.quantityAvailable}
          pricePerUnit={listing.pricePerUnit}
        />
      )}
    </>
  );
}
