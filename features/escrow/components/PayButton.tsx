"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";

import { FormError } from "@/components/shared/FormField";
import { Button } from "@/components/ui/Button";

import { payTransaction } from "../server/actions";

/**
 * Tombol `Bayar Sekarang`.
 *
 * BE: aksi mengembalikan token Snap; komponen ini memuat skrip Midtrans Snap
 * (`NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) lalu memanggil `window.snap.pay(token)`.
 * Status akhir tetap ditentukan webhook, bukan callback di peramban — setelah
 * jendela Snap ditutup, halaman cukup `router.refresh()`.
 */
export function PayButton({
  transactionId,
  label,
}: {
  transactionId: string;
  label: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pay() {
    setError(null);
    startTransition(async () => {
      const result = await payTransaction({ transactionId });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success("Pembayaran diterima dan ditahan Tanera");
      router.push(`/transaksi/${transactionId}`);
    });
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <Button size="lg" block onClick={pay} loading={pending} disabled={pending}>
        {pending ? null : <Lock aria-hidden="true" />}
        {pending ? "Memproses pembayaran…" : label}
      </Button>
    </div>
  );
}
