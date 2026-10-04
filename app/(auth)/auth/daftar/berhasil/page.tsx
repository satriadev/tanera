import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ResendVerificationForm } from "@/features/auth";

export const metadata: Metadata = {
  title: "Cek email Anda",
  robots: { index: false },
};

export default function DaftarBerhasilPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Cek email Anda</h1>
        <p className="text-sm text-muted-foreground">
          Tinggal satu langkah lagi sebelum mulai bertransaksi dengan tetangga.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-brand p-4">
        <MailCheck
          className="mt-0.5 size-5 shrink-0 text-surface-brand-foreground"
          aria-hidden="true"
        />
        <div className="space-y-1 text-sm">
          <p className="text-body-strong">Tautan verifikasi telah dikirim</p>
          <p className="text-muted-foreground">
            Buka tautan di kotak masuk email Anda untuk mengaktifkan akun. Email
            terverifikasi diperlukan demi keamanan kesepakatan jual-beli dan barter panen.
          </p>
        </div>
      </div>

      <ResendVerificationForm />

      <div>
        <Button asChild variant="ghost" className="w-full">
          <Link href="/auth/masuk">Kembali ke halaman masuk</Link>
        </Button>
      </div>
    </div>
  );
}
