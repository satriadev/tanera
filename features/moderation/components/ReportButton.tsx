"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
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

import { REPORT_TARGET_LABEL } from "../constants";
import { createReport } from "../server/actions";
import type { ReportTarget } from "../types";

/**
 * Tombol `Laporkan` — FRM-10. Laporan masuk antrean `/admin/laporan`.
 * Tombolnya sengaja tenang (ghost, kecil): ini bukan aksi utama halaman.
 */
export function ReportButton({
  targetType,
  targetId,
  className,
}: {
  targetType: ReportTarget;
  targetId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const id = `alasan-laporan-${targetType}-${targetId}`;
  const label = REPORT_TARGET_LABEL[targetType].toLowerCase();

  function submit() {
    setError(null);
    setFieldError(undefined);
    startTransition(async () => {
      const result = await createReport({ targetType, targetId, reason });
      if (!result.ok) {
        const reasonError = result.fieldErrors?.reason?.[0];
        if (reasonError) setFieldError(reasonError);
        else setError(result.message);
        return;
      }
      setOpen(false);
      setReason("");
      toast.success("Laporan terkirim. Terima kasih, moderator akan meninjaunya.");
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className={className}>
          <Flag aria-hidden="true" />
          Laporkan
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Laporkan {label}</DialogTitle>
          <DialogDescription>
            Laporan dibaca moderator Tanera. Identitas Anda tidak ditampilkan kepada pihak
            yang dilaporkan.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <FormError message={error} />
          <FormField
            id={id}
            label="Apa masalahnya?"
            required
            help="Mis. penipuan, informasi menyesatkan, atau bahasa kasar."
            error={fieldError}
          >
            <Textarea
              id={id}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              invalid={!!fieldError}
              maxLength={500}
              rows={4}
            />
          </FormField>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Batal
            </Button>
          </DialogClose>
          <Button onClick={submit} loading={pending} disabled={pending}>
            Kirim Laporan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
