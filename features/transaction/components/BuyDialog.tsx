"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Banknote, Minus, Plus } from "lucide-react";

import { FormError, FormField } from "@/components/shared/FormField";
import { Money } from "@/components/shared/Money";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { ESCROW_EXPLAINER } from "@/lib/copy";

import { startPurchaseSchema } from "../schema";
import { startPurchase } from "../server/actions";
import type { PurchaseListing } from "../types";
import { toast } from "sonner";

/**
 * Dialog `Beli` — MKT-08: kuantitas → ringkasan harga → ruang negosiasi.
 *
 * Disiapkan untuk halaman detail listing (`/jelajah/[listingId]`) dan panel
 * obrolan yang belum punya transaksi. Membeli belum memindahkan uang: ia
 * membuka negosiasi, dan harga final dibekukan di dokumen kesepakatan.
 */
export function BuyDialog({
  listing,
  triggerVariant = "primary",
  triggerBlock = false,
}: {
  listing: PurchaseListing;
  triggerVariant?: "primary" | "secondary";
  triggerBlock?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const numeric = Number(quantity.replace(",", "."));
  const valid = Number.isFinite(numeric) && numeric > 0;
  const subtotal = valid ? Math.round(numeric * listing.pricePerUnit) : 0;

  function step(delta: number) {
    const current = valid ? numeric : 0;
    const next = Math.max(1, Math.min(listing.quantityAvailable, current + delta));
    setQuantity(String(next));
  }

  function submit() {
    setFormError(null);
    const parsed = startPurchaseSchema.safeParse({
      listingId: listing.id,
      quantity: numeric,
    });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    if (numeric > listing.quantityAvailable) {
      setFieldError(
        `Maksimum ${listing.quantityAvailable} ${listing.unit} yang tersedia`,
      );
      return;
    }
    setFieldError(undefined);

    startTransition(async () => {
      const result = await startPurchase(parsed.data);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      if (result.data.reused) {
        toast.info(
          "Anda masih punya transaksi berjalan untuk panen ini. Ubah jumlahnya lewat kesepakatan di ruang obrolan.",
        );
      }
      router.push(`/obrolan/${result.data.threadId}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} block={triggerBlock}>
          <Banknote aria-hidden="true" />
          Beli
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Beli {listing.title}</DialogTitle>
          <DialogDescription>
            Tentukan jumlahnya. Detail akhir dan jadwal disepakati di ruang negosiasi.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-5">
          <FormError message={formError} />

          <FormField
            id="jumlah-beli"
            label={`Jumlah (${listing.unit})`}
            required
            help={`Tersedia ${listing.quantityAvailable} ${listing.unit}`}
            error={fieldError}
          >
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Kurangi jumlah"
                onClick={() => step(-1)}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Input
                id="jumlah-beli"
                inputMode="decimal"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                invalid={Boolean(fieldError)}
                className="text-center"
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Tambah jumlah"
                onClick={() => step(1)}
              >
                <Plus aria-hidden="true" />
              </Button>
            </div>
          </FormField>

          <dl className="space-y-2 rounded-md border border-border bg-surface-muted p-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Harga</dt>
              <dd>
                <Money amount={listing.pricePerUnit} unit={listing.unit} />
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-2">
              <dt className="font-medium">Perkiraan total</dt>
              <dd>
                <Money amount={subtotal} />
              </dd>
            </div>
          </dl>

          <p className="text-sm text-muted-foreground">{ESCROW_EXPLAINER}</p>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Batal
            </Button>
          </DialogClose>
          <Button onClick={submit} loading={pending} disabled={pending}>
            {pending ? "Membuka negosiasi…" : "Lanjut ke Negosiasi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
