"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";

import { FormError } from "@/components/shared/FormField";
import { Button } from "@/components/ui/Button";
import { clientEnv } from "@/lib/config/env";

import { payTransaction } from "../server/actions";

type SnapCallbacks = {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
};

declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

/** Memuat skrip Midtrans Snap sekali; URL sandbox/produksi ditentukan server. */
function loadSnap(src: string, clientKey: string): Promise<void> {
  if (window.snap) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("snap")), { once: true });
    if (!existing) {
      script.src = src;
      script.async = true;
      script.dataset.clientKey = clientKey;
      document.head.appendChild(script);
    }
  });
}

/**
 * Tombol `Bayar Sekarang`.
 *
 * Aksi mengembalikan token Snap; komponen ini memuat skrip Midtrans Snap
 * (`NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) lalu memanggil `window.snap.pay(token)`.
 * Status akhir tetap ditentukan webhook, bukan callback di peramban — setelah
 * jendela Snap ditutup, halaman cukup dimuat ulang.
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
  const clientKey = clientEnv.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;

  function pay() {
    setError(null);
    startTransition(async () => {
      if (!clientKey) {
        setError("Pembayaran belum dapat digunakan. Coba lagi nanti.");
        return;
      }
      const result = await payTransaction({ transactionId });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      try {
        await loadSnap(result.data.snapScriptUrl, clientKey);
      } catch {
        setError(
          "Halaman pembayaran gagal dimuat. Periksa koneksi Anda, lalu coba lagi.",
        );
        return;
      }
      window.snap?.pay(result.data.snapToken, {
        onSuccess: () => {
          toast.success("Pembayaran diterima. Status akan diperbarui sebentar lagi.");
          router.push(`/transaksi/${transactionId}`);
          router.refresh();
        },
        onPending: () => {
          toast.info("Menunggu pembayaran Anda diselesaikan.");
          router.push(`/transaksi/${transactionId}`);
          router.refresh();
        },
        onError: () => setError("Pembayaran gagal. Silakan coba lagi."),
        onClose: () => router.refresh(),
      });
    });
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <Button size="lg" block onClick={pay} loading={pending} disabled={pending}>
        {pending ? null : <Lock aria-hidden="true" />}
        {pending ? "Menyiapkan pembayaran…" : label}
      </Button>
    </div>
  );
}
