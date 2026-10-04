"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShoppingBag, Minus, Plus } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { startPurchaseNegotiation } from "../server/actions";

export function PurchaseDialog({
  isOpen,
  onClose,
  listingId,
  title,
  unit,
  quantityAvailable,
  pricePerUnit,
}: {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  title: string;
  unit: string;
  quantityAvailable: number;
  pricePerUnit: number;
}) {
  const router = useRouter();
  const [quantity, setQuantity] = React.useState<number>(1);
  const [isPending, startTransition] = React.useTransition();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Reset state saat dialog dibuka (pola resmi React untuk menyinkronkan prop ke state)
  const [prevOpen, setPrevOpen] = React.useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setQuantity(1);
      setErrorMessage(null);
    }
  }

  const totalPrice = quantity * pricePerUnit;

  function handleDecrement() {
    setQuantity((prev) => Math.max(1, prev - 1));
    setErrorMessage(null);
  }

  function handleIncrement() {
    setQuantity((prev) => Math.min(quantityAvailable, prev + 1));
    setErrorMessage(null);
  }

  function handleQuantityChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = Number(e.target.value);
    if (Number.isNaN(val) || val < 1) {
      setQuantity(1);
    } else if (val > quantityAvailable) {
      setQuantity(quantityAvailable);
      setErrorMessage(`Kuantitas maksimum adalah ${quantityAvailable} ${unit}`);
    } else {
      setQuantity(val);
      setErrorMessage(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (quantity < 1 || quantity > quantityAvailable) {
      setErrorMessage(`Kuantitas harus antara 1 dan ${quantityAvailable} ${unit}`);
      return;
    }

    startTransition(async () => {
      const result = await startPurchaseNegotiation({
        listingId,
        quantity,
      });

      if (!result.ok) {
        setErrorMessage(result.message);
        toast.error(result.message);
        return;
      }

      if (result.data.reused) {
        toast.info(
          "Anda masih punya transaksi berjalan untuk panen ini. Ubah jumlahnya lewat kesepakatan di ruang obrolan.",
        );
      } else {
        toast.success("Ruang kesepakatan berhasil dibuka.");
      }
      onClose();
      router.push(result.data.redirectUrl);
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="size-5 text-primary" aria-hidden="true" />
            <span>Ajukan Pembelian</span>
          </DialogTitle>
          <DialogDescription>
            Tentukan jumlah panen yang ingin Anda beli. Transaksi akan dilanjutkan di
            ruang obrolan negosiasi.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Info Produk Ringkas */}
          <div className="rounded-md border border-border bg-surface-muted p-3">
            <h4 className="text-body-strong">{title}</h4>
            <div className="mt-1 flex items-baseline justify-between text-caption">
              <span className="text-muted-foreground">Harga satuan:</span>
              <Money amount={pricePerUnit} unit={unit} className="font-semibold" />
            </div>
            <div className="flex items-baseline justify-between text-caption">
              <span className="text-muted-foreground">Stok tersedia:</span>
              <span className="text-foreground">
                <Quantity value={quantityAvailable} unit={unit} />
              </span>
            </div>
          </div>

          {/* Stepper Kuantitas */}
          <div className="space-y-2">
            <label htmlFor="purchase-qty" className="text-label text-muted-foreground">
              JUMLAH YANG DIBELI ({unit.toUpperCase()})
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleDecrement}
                disabled={quantity <= 1 || isPending}
                aria-label="Kurangi jumlah"
                className="size-10 p-0"
              >
                <Minus className="size-4" aria-hidden="true" />
              </Button>

              <Input
                id="purchase-qty"
                type="number"
                min={1}
                max={quantityAvailable}
                value={quantity}
                onChange={handleQuantityChange}
                className="text-center text-body-strong font-semibold"
                disabled={isPending}
                required
              />

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleIncrement}
                disabled={quantity >= quantityAvailable || isPending}
                aria-label="Tambah jumlah"
                className="size-10 p-0"
              >
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>

            {errorMessage && (
              <p className="text-caption text-danger" role="alert">
                {errorMessage}
              </p>
            )}
          </div>

          {/* Ringkasan Total Harga */}
          <div className="rounded-md border border-border bg-surface p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-body text-muted-foreground">
                Total Estimasi Harga:
              </span>
              <Money amount={totalPrice} className="text-h3 font-bold text-primary" />
            </div>
          </div>

          <DialogFooter className="mt-6 flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isPending}
              className="gap-2"
            >
              {isPending ? "Membuka Obrolan…" : "Lanjut ke Obrolan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
