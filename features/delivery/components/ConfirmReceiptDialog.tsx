"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PackageCheck } from "lucide-react";
import { toast } from "sonner";

import { FormError } from "@/components/shared/FormField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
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

import { confirmReceipt } from "../server/actions";

/**
 * `Konfirmasi Penerimaan` — LOG-08. Satu-satunya tombol pengguna yang dapat
 * memicu pelepasan dana (BR-02), jadi akibatnya ditulis jelas sebelum ditekan
 * dan pengguna diminta menyatakan sudah memeriksa barang.
 *
 * Tindakan ini tidak dapat dibatalkan — tanpa modul sengketa, tidak ada
 * jalur pengembalian dana (SPEC.md §3.1).
 */
export function ConfirmReceiptDialog({
  transactionId,
  senderName,
  usesEscrow,
  isBarter,
  reviewHref,
}: {
  transactionId: string;
  senderName: string;
  usesEscrow: boolean;
  isBarter: boolean;
  /** Diisi bila setelah selesai pengguna berhak memberi ulasan. */
  reviewHref: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [inspected, setInspected] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    if (!inspected) {
      setCheckError("Centang setelah Anda memeriksa barang");
      return;
    }
    setCheckError(null);
    startTransition(async () => {
      const result = await confirmReceipt({ transactionId, inspected });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOpen(false);
      if (result.data.completed) {
        toast.success("Penerimaan dikonfirmasi. Transaksi selesai.");
        if (reviewHref) {
          router.push(reviewHref);
          return;
        }
      } else {
        toast.success("Penerimaan dikonfirmasi. Menunggu konfirmasi arah sebaliknya.");
      }
      router.refresh();
    });
  }

  const consequences = [
    usesEscrow
      ? isBarter
        ? "Bila kedua arah sudah diterima, uang penyeimbang diteruskan ke penerimanya."
        : `Dana diteruskan ke ${senderName}. Langkah ini tidak dapat dibatalkan.`
      : "Barter selesai setelah kedua pihak mengonfirmasi penerimaan.",
    "Stok listing dikurangi sesuai kesepakatan.",
    isBarter
      ? "Riwayat barter tercatat di profil kedua pihak."
      : "Anda dapat memberi ulasan untuk penjual selama 30 hari.",
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button block size="lg">
          <PackageCheck aria-hidden="true" />
          Konfirmasi Penerimaan
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Konfirmasi barang sudah Anda terima?</DialogTitle>
          <DialogDescription>
            Periksa jumlah dan kondisi barang dari {senderName} sebelum melanjutkan.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <FormError message={error} />
          <ul className="list-disc space-y-2 pl-5 text-sm">
            {consequences.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {usesEscrow && !isBarter ? (
            <Alert tone="warning">
              Bila barang tidak sesuai, jangan konfirmasi dulu. Bicarakan dengan{" "}
              {senderName} lewat obrolan. Tanpa konfirmasi, dana tetap diteruskan otomatis
              72 jam setelah barang ditandai tiba.
            </Alert>
          ) : null}
          <div className="space-y-1.5">
            <label
              htmlFor="sudah-diperiksa"
              className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"
            >
              <Checkbox
                id="sudah-diperiksa"
                checked={inspected}
                onCheckedChange={(value) => setInspected(value === true)}
                className="mt-0.5"
              />
              <span>
                Saya sudah memeriksa barang: jumlah dan kondisinya sesuai kesepakatan.
              </span>
            </label>
            {checkError ? <p className="text-sm text-danger">{checkError}</p> : null}
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Belum
            </Button>
          </DialogClose>
          <Button onClick={submit} loading={pending} disabled={pending}>
            {pending ? "Mengonfirmasi…" : "Ya, Sudah Diterima"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
