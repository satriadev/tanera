"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CircleX } from "lucide-react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/shared/FormField";
import { Alert } from "@/components/ui/Alert";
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
import { CANCEL_PENALTY_EXPLAINER } from "@/lib/copy";

import { cancelTransactionSchema } from "../schema";
import { cancelTransaction } from "../server/actions";

/**
 * Pembatalan transaksi — BR-10.
 *
 * Alasan wajib ditulis: mitra berhak tahu, dan alasannya tercatat di jejak
 * peristiwa. Bila kesepakatan sudah terkunci, peringatan penalti Trust Score
 * ditampilkan SEBELUM tombol ditekan, bukan sesudahnya.
 */
export function CancelTransactionDialog({
  transactionId,
  agreementLocked,
}: {
  transactionId: string;
  agreementLocked: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setFormError(null);
    const parsed = cancelTransactionSchema.safeParse({ transactionId, reason });
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues.find((issue) => issue.path[0] === "reason")?.message,
      );
      return;
    }
    setFieldError(undefined);

    startTransition(async () => {
      const result = await cancelTransaction(parsed.data);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      setOpen(false);
      toast.success("Transaksi dibatalkan");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="danger" block>
          <CircleX aria-hidden="true" />
          Batalkan Transaksi
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Batalkan transaksi ini?</DialogTitle>
          <DialogDescription>
            Mitra Anda akan menerima pemberitahuan beserta alasan yang Anda tulis.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {agreementLocked ? (
            <Alert tone="warning" title="Kesepakatan sudah disetujui kedua pihak">
              {CANCEL_PENALTY_EXPLAINER}
            </Alert>
          ) : null}

          <FormError message={formError} />

          <FormField
            id="alasan-batal"
            label="Alasan pembatalan"
            required
            help="Contoh: stok habis dipanen lebih dulu, atau jadwal tidak cocok."
            error={fieldError}
          >
            <Textarea
              id="alasan-batal"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              invalid={Boolean(fieldError)}
              maxLength={300}
              rows={3}
            />
          </FormField>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Kembali
            </Button>
          </DialogClose>
          <Button variant="danger" onClick={submit} loading={pending} disabled={pending}>
            {pending ? "Membatalkan…" : "Ya, Batalkan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
