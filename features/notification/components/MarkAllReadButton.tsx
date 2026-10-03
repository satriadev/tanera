"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";

import { markAllNotificationsRead } from "../server/actions";

export function MarkAllReadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await markAllNotificationsRead();
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          router.refresh();
        })
      }
    >
      <CheckCheck aria-hidden="true" />
      Tandai Semua Dibaca
    </Button>
  );
}
