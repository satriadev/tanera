"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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

import { REPORT_STATUS_LABEL } from "../constants";
import { resolveReport } from "../server/actions";

/**
 * Menutup satu laporan: ditindaklanjuti atau diabaikan. Alasan wajib,
 * karena keputusan moderasi harus dapat ditelusuri.
 */
export function ResolveReportDialog({ reportId }: { reportId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ResolveButton reportId={reportId} status="actioned" />
      <ResolveButton reportId={reportId} status="dismissed" />
    </div>
  );
}

function ResolveButton({
  reportId,
  status,
}: {
  reportId: string;
  status: "actioned" | "dismissed";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const actioned = status === "actioned";
  const id = `catatan-${status}-${reportId}`;

  function submit() {
    setError(null);
    setFieldError(undefined);
    startTransition(async () => {
      const result = await resolveReport({ reportId, status, note });
      if (!result.ok) {
        const noteError = result.fieldErrors?.note?.[0];
        if (noteError) setFieldError(noteError);
        else setError(result.message);
        return;
      }
      setOpen(false);
      setNote("");
      toast.success(`Laporan ditandai ${REPORT_STATUS_LABEL[status].toLowerCase()}.`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={actioned ? "secondary" : "ghost"} size="sm">
          {actioned ? "Tindak Lanjuti" : "Abaikan"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {actioned ? "Tindak lanjuti laporan" : "Abaikan laporan"}
          </DialogTitle>
          <DialogDescription>
            {actioned
              ? "Catat tindakan yang Anda ambil, mis. listing dijeda atau kiriman disembunyikan."
              : "Catat alasan laporan ini tidak memerlukan tindakan."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <FormError message={error} />
          <FormField id={id} label="Catatan moderator" required error={fieldError}>
            <Textarea
              id={id}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              invalid={!!fieldError}
              maxLength={500}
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
          <Button onClick={submit} loading={pending} disabled={pending}>
            {actioned ? "Simpan Tindakan" : "Abaikan Laporan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
