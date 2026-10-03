import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ketentuan layanan",
};

/**
 * Isi ketentuan layanan belum ditulis.
 *
 * Halaman ini sengaja jujur menyatakan itu, bukan diisi teks hukum karangan.
 * Dokumen palsu pada halaman yang mengatur hak pengguna lebih berbahaya
 * daripada halaman yang mengakui belum siap.
 *
 * Harus selesai sebelum pilot dibuka ke publik — khususnya pasal tentang
 * penitipan dana (escrow) dan penyelesaian sengketa.
 */
export default function TermsPage() {
  return (
    <article className="mx-auto max-w-prose px-4 py-12 md:px-6">
      <h1 className="text-h1">Ketentuan layanan</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        Dokumen ini sedang disusun dan belum berlaku. Sebelum Tanera dibuka untuk umum,
        ketentuan layanan akan diterbitkan di halaman ini, mencakup hak dan kewajiban
        pengguna, aturan transaksi jual-beli dan barter, mekanisme penitipan dana, serta
        penyelesaian sengketa.
      </p>
      <p className="mt-4 text-sm text-muted-foreground">
        Selama masa uji coba, pemakaian Tanera bersifat sukarela dan terbatas pada peserta
        pilot.
      </p>
    </article>
  );
}
