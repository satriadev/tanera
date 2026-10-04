"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FileSignature } from "lucide-react";
import { toast } from "sonner";

import { FormError } from "@/components/shared/FormField";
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
} from "@/components/ui/Dialog";

import { signAgreement } from "../server/actions";

/**
 * Panel ACC — DEAL-04.
 *
 * Dua langkah yang disengaja: centang "sudah membaca", lalu dialog yang
 * menyebut akibatnya dengan kalimat biasa. ACC adalah tindakan yang mengikat
 * (harga dibekukan, alamat dibuka, pembatalan berpenalti), jadi tidak boleh
 * terjadi karena salah ketuk.
 */
export function SignaturePanel({
  agreementId,
  version,
  transactionId,
  counterpartName,
  counterpartSigned,
  consequences,
}: {
  agreementId: string;
  version: number;
  transactionId: string;
  counterpartName: string;
  counterpartSigned: boolean;
  /** Akibat ACC bagi pengguna ini, disusun halaman dari jenis & peran transaksi. */
  consequences: string[];
}) {
  const router = useRouter();
  const [confirmRead, setConfirmRead] = useState(false);
  const [open, setOpen] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openConfirm() {
    if (!confirmRead) {
      setCheckError("Centang pernyataan ini sebelum menekan ACC");
      return;
    }
    setCheckError(null);
    setFormError(null);
    setOpen(true);
  }

  function sign() {
    startTransition(async () => {
      const result = await signAgreement({ agreementId, confirmRead });
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      setOpen(false);
      if (result.data.locked) {
        toast.success("Kesepakatan terkunci. Kedua pihak sudah ACC.");
        router.push(`/transaksi/${transactionId}`);
      } else {
        toast.success(`Persetujuan Anda tercatat. Menunggu ${counterpartName}.`);
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="panel-acc"
      className="space-y-4 rounded-lg border border-warning/30 bg-warning-soft p-4"
    >
      <div className="space-y-1">
        <h2 id="panel-acc" className="flex items-center gap-2 text-body-strong">
          <FileSignature className="size-4" aria-hidden="true" />
          Persetujuan Anda dibutuhkan
        </h2>
        <p className="text-sm text-muted-foreground">
          {counterpartSigned
            ? `${counterpartName} sudah ACC versi ${version}. Kesepakatan terkunci begitu Anda menyetujui.`
            : `Setelah Anda ACC, kesepakatan menunggu persetujuan ${counterpartName}.`}
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="sudah-membaca"
          className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"
        >
          <Checkbox
            id="sudah-membaca"
            checked={confirmRead}
            onCheckedChange={(value) => setConfirmRead(value === true)}
            className="mt-0.5"
            aria-invalid={checkError ? true : undefined}
            aria-describedby={checkError ? "sudah-membaca-error" : undefined}
          />
          <span>
            Saya sudah membaca seluruh isi kesepakatan versi {version} dan menyetujuinya.
          </span>
        </label>
        {checkError ? (
          <p id="sudah-membaca-error" className="text-sm text-danger">
            {checkError}
          </p>
        ) : null}
      </div>

      <Button block size="lg" onClick={openConfirm}>
        ACC Kesepakatan
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ACC kesepakatan versi {version}?</DialogTitle>
            <DialogDescription>
              Periksa sekali lagi akibatnya sebelum menyetujui.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <FormError message={formError} />
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {consequences.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={pending}>
                Periksa Lagi
              </Button>
            </DialogClose>
            <Button onClick={sign} loading={pending} disabled={pending}>
              {pending ? "Menyimpan persetujuan…" : "Ya, ACC"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
