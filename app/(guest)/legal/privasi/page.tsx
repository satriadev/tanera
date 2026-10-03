import type { Metadata } from "next";

import { LOCATION_PRIVACY_EXPLAINER } from "@/lib/copy";

export const metadata: Metadata = {
  title: "Kebijakan privasi",
};

/**
 * Kebijakan privasi lengkap belum ditulis, tetapi bagian lokasi sudah dapat
 * dinyatakan sekarang karena perilakunya sudah ditetapkan di SPEC.md §9.9 dan
 * dipaksakan di lapisan kueri — jadi ini bukan janji, melainkan deskripsi.
 */
export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-prose space-y-6 px-4 py-12 md:px-6">
      <div className="space-y-4">
        <h1 className="text-h1">Kebijakan privasi</h1>
        <p className="text-sm text-muted-foreground">
          Dokumen lengkap sedang disusun dan akan diterbitkan sebelum Tanera dibuka untuk
          umum. Satu hal yang sudah berlaku sejak sekarang kami nyatakan di bawah.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-h2">Lokasi Anda</h2>
        <p className="text-sm text-muted-foreground">{LOCATION_PRIVACY_EXPLAINER}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-h2">Yang akan dicakup dokumen lengkap</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
          <li>Data yang dikumpulkan dan alasannya.</li>
          <li>Berapa lama data disimpan.</li>
          <li>Pihak ketiga yang memproses data: penyedia pembayaran, cuaca, dan AI.</li>
          <li>Cara mengekspor dan menghapus data Anda.</li>
        </ul>
      </section>
    </article>
  );
}
