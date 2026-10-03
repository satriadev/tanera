"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Truck } from "lucide-react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/shared/FormField";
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
import { Textarea } from "@/components/ui/Textarea";

import { useCurrentLocation } from "../hooks/useCurrentLocation";
import { advanceDelivery } from "../server/actions";
import type { DeliveryView } from "../types";
import { LocationCapture } from "./LocationCapture";

/**
 * Pengirim memajukan tahap pengantaran — LOG-02, LOG-03, LOG-10.
 *
 * Setiap perubahan tahap boleh disertai catatan dan, pada `Tandai Berangkat`
 * dan `Tandai Tiba`, lokasi pengantar. Keduanya OPSIONAL: banyak pengantar
 * hanya membagikan lokasi sekali, saat sudah sampai — dan itu cukup. Lokasi
 * dibaca hanya saat tombolnya ditekan, tidak otomatis.
 *
 * Tidak ada tombol mundur: tahap yang sudah lewat tidak dapat diulang
 * (`advance_delivery()` menolaknya).
 */

const NOTE_PLACEHOLDER: Record<string, string> = {
  preparing: "Contoh: dipanen pagi ini, dikemas dalam wadah berventilasi.",
  in_transit: "Contoh: berangkat naik motor, perkiraan 20 menit.",
  arrived: "Contoh: dititipkan ke Bu Ani di warung depan gang.",
};

/** Kapan lokasi berguna untuk tiap tahap, dan akibatnya bila dilewati. */
const LOCATION_COPY: Partial<
  Record<
    NonNullable<DeliveryView["nextStep"]>["to"],
    { description: string; skip: string }
  >
> = {
  in_transit: {
    description: "Bagikan lokasi tempat Anda berangkat.",
    skip: "Bila dilewati, posisi barang di peta diperkirakan dari jadwal.",
  },
  arrived: {
    description: "Bagikan lokasi saat Anda sudah berada di tempat penerima.",
    skip: "Bila dilewati, peta menandai barang di area tujuan.",
  },
};

export function AdvanceDeliveryButton({
  deliveryId,
  step,
  method,
  receiverName,
  variant = "primary",
}: {
  deliveryId: string;
  step: NonNullable<DeliveryView["nextStep"]>;
  method: DeliveryView["method"];
  receiverName: string;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const location = useCurrentLocation();
  // Ambil sendiri: `Siap Diambil` terjadi di tempat pengirim sendiri, jadi
  // lokasinya sudah diketahui dari titik asal.
  const locationCopy = method === "buyer_pickup" ? undefined : LOCATION_COPY[step.to];

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setError(null);
      location.reset();
    }
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await advanceDelivery({
        deliveryId,
        toStatus: step.to,
        note,
        location:
          locationCopy && location.state.status === "ready"
            ? location.state.reading
            : null,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onOpenChange(false);
      setNote("");
      toast.success(`Status diperbarui. ${receiverName} sudah diberi tahu.`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant={variant} block>
          <Truck aria-hidden="true" />
          {step.label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{step.label}?</DialogTitle>
          <DialogDescription>{step.hint}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <FormError message={error} />
          {locationCopy ? (
            <LocationCapture
              id={`lokasi-${deliveryId}`}
              state={location.state}
              onLocate={location.locate}
              onClear={location.reset}
              description={locationCopy.description}
              skipText={locationCopy.skip}
            />
          ) : null}
          <FormField
            id={`catatan-${deliveryId}`}
            label="Catatan untuk penerima"
            help="Opsional. Tercatat di jejak pengantaran."
          >
            <Textarea
              id={`catatan-${deliveryId}`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={NOTE_PLACEHOLDER[step.to]}
              maxLength={200}
              rows={3}
            />
          </FormField>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Batal
            </Button>
          </DialogClose>
          <Button
            onClick={submit}
            loading={pending}
            disabled={pending || location.state.status === "locating"}
          >
            {pending ? "Memperbarui…" : step.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
