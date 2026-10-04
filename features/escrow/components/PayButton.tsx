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

type SyncStatus = "paid" | "pending" | "failed" | "expired" | "unchanged";

/**
 * Meminta server memverifikasi pembayaran ke Midtrans
 * (`/api/webhooks/midtrans/sync`). Callback Snap sendiri tidak dipercaya.
 */
async function verifyPayment(transactionId: string): Promise<SyncStatus | null> {
  try {
    const response = await fetch("/api/webhooks/midtrans/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { status?: SyncStatus };
    return body.status ?? null;
  } catch {
    return null;
  }
}

/**
 * Tombol `Bayar Sekarang`.
 *
 * Aksi mengembalikan token Snap; komponen ini memuat skrip Midtrans Snap
 * (`NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) lalu memanggil `window.snap.pay(token)`.
 * Status akhir ditentukan server: webhook, atau verifikasi ke Status API
 * Midtrans yang dipicu callback Snap / tombol `Periksa Status Pembayaran`.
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
  const [checking, startChecking] = useTransition();
  const clientKey = clientEnv.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;

  function checkStatus(afterSnap: boolean) {
    setError(null);
    startChecking(async () => {
      const status = await verifyPayment(transactionId);
      if (status === "paid") {
        toast.success("Pembayaran terverifikasi. Dana ditahan Tanera.");
      } else if (status === "failed" || status === "expired") {
        setError("Pembayaran tidak berhasil. Silakan bayar ulang.");
      } else if (afterSnap) {
        toast.info(
          "Pembayaran sedang diverifikasi. Periksa lagi dalam beberapa saat bila status belum berubah.",
        );
      } else {
        toast.info("Pembayaran belum kami terima dari Midtrans.");
      }
      router.push(`/transaksi/${transactionId}`);
      router.refresh();
    });
  }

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
        onSuccess: () => checkStatus(true),
        onPending: () => checkStatus(true),
        onError: () => setError("Pembayaran gagal. Silakan coba lagi."),
        onClose: () => router.refresh(),
      });
    });
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />
      <Button
        size="lg"
        block
        onClick={pay}
        loading={pending}
        disabled={pending || checking}
      >
        {pending ? null : <Lock aria-hidden="true" />}
        {pending ? "Menyiapkan pembayaran…" : label}
      </Button>
      <Button
        variant="secondary"
        block
        onClick={() => checkStatus(false)}
        loading={checking}
        disabled={pending || checking}
      >
        {checking ? "Memeriksa…" : "Periksa Status Pembayaran"}
      </Button>
    </div>
  );
}
