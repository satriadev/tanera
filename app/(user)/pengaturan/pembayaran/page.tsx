import type { Metadata } from "next";

import { PaymentActivityView, getPaymentActivity } from "@/features/escrow";

export const metadata: Metadata = {
  title: "Pengaturan Pembayaran",
  robots: { index: false },
};

/**
 * Pembayaran — riwayat dana lewat rekening bersama Tanera.
 *
 * Belum ada formulir rekening penerima: skema belum punya tabelnya, dan
 * pencairan ke penjual lewat disbursement Midtrans belum dirancang
 * (SPEC.md §5). Halaman ini sengaja hanya menampilkan apa yang tercatat.
 */
export default async function SettingsPaymentPage() {
  const activity = await getPaymentActivity();

  return (
    <section aria-labelledby="judul-pembayaran" className="space-y-4">
      <div className="space-y-1">
        <h2 id="judul-pembayaran" className="text-h3">
          Pembayaran
        </h2>
        <p className="text-sm text-muted-foreground">
          Uang jual-beli ditahan Tanera dan baru diteruskan ke penjual setelah pembeli
          mengonfirmasi penerimaan, atau otomatis 72 jam setelah barang tiba.
        </p>
      </div>
      <PaymentActivityView activity={activity} />
    </section>
  );
}
