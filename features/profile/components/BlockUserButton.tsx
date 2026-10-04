"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Ban } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/AlertDialog";
import { Button } from "@/components/ui/Button";

import { blockUser, unblockUser } from "../server/actions";

/**
 * AUTH-10 — blokir / buka blokir. Memblokir selalu lewat konfirmasi karena
 * memutus obrolan; membuka blokir langsung.
 */
export function BlockUserButton({
  userId,
  displayName,
  blocked,
}: {
  userId: string;
  displayName: string;
  blocked: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function run(action: typeof blockUser, success: string) {
    startTransition(async () => {
      const result = await action({ userId });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setOpen(false);
      toast.success(success);
      router.refresh();
    });
  }

  if (blocked) {
    return (
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        disabled={pending}
        onClick={() => run(unblockUser, `Blokir untuk ${displayName} dibuka`)}
      >
        Buka Blokir
      </Button>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Ban aria-hidden="true" />
          Blokir
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Blokir {displayName}?</AlertDialogTitle>
          <AlertDialogDescription>
            Anda dan {displayName} tidak dapat saling mengirim pesan, membuka obrolan
            baru, membeli, atau mengajukan barter. Transaksi yang kesepakatannya sudah
            terkunci tetap dapat diselesaikan. Blokir dapat dibuka kapan saja.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              run(blockUser, `${displayName} diblokir`);
            }}
          >
            Blokir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
