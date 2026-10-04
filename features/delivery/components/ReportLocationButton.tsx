"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MapPin } from "lucide-react";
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
import { recordDeliveryLocation } from "../server/actions";
import { LocationCapture } from "./LocationCapture";

/**
 * Laporan lokasi di tengah perjalanan, tanpa mengubah tahap — LOG-10.
 *
 * Sepenuhnya sukarela dan tidak pernah diminta berulang: pengantar yang
 * tidak pernah menekan tombol ini tetap menyelesaikan pengantaran seperti
 * biasa. Karena itu tombolnya sekunder, dan penerima tidak mendapat
 * notifikasi — perubahannya cukup terlihat di peta.
 *
 * Lokasi dibaca otomatis saat dialog dibuka: membuka dialog ini sudah
 * merupakan permintaan untuk membagikan lokasi.
 */
export function ReportLocationButton({
  deliveryId,
  receiverName,
}: {
  deliveryId: string;
  receiverName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const location = useCurrentLocation();

  function onOpenChange(next: boolean) {
    setOpen(next);
    setError(null);
    if (next) location.locate();
    else location.reset();
  }

  function submit() {
    if (location.state.status !== "ready") return;
    const reading = location.state.reading;
    setError(null);
    startTransition(async () => {
      const result = await recordDeliveryLocation({
        deliveryId,
        note,
        location: reading,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onOpenChange(false);
      setNote("");
      toast.success(`Lokasi dibagikan. ${receiverName} dapat melihatnya di peta.`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" block>
          <MapPin aria-hidden="true" />
          Laporkan Lokasi
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Laporkan lokasi</DialogTitle>
          <DialogDescription>
            Tahap pengantaran tidak berubah. Lokasi tercatat di jejak pengantaran.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <FormError message={error} />
          <LocationCapture
            id={`laporan-${deliveryId}`}
            state={location.state}
            onLocate={location.locate}
            description={`${receiverName} melihat perkiraan posisi barang di peta.`}
          />
          <FormField
            id={`catatan-lokasi-${deliveryId}`}
            label="Catatan untuk penerima"
            help="Opsional, mis. alasan tertahan."
          >
            <Textarea
              id={`catatan-lokasi-${deliveryId}`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: tertahan hujan di Cicadas, lanjut 15 menit lagi."
              maxLength={200}
              rows={2}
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
            disabled={pending || location.state.status !== "ready"}
          >
            {pending ? "Mengirim…" : "Kirim Lokasi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
