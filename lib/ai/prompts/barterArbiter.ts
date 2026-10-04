/**
 * Prompt Fair-Trade Arbiter — SPEC.md §10.3.
 *
 * Semua angka di masukan dihitung KODE (`lib/barter.ts`). AI hanya memilih
 * satu rekomendasi dari kandidat yang sudah dihitung, lalu menjelaskannya.
 * Keluaran divalidasi `barterArbiterSchema`, dan rekomendasi yang tidak
 * cocok dengan kandidat ditolak pemanggil.
 *
 * Bahasa Indonesia, sapaan "Anda", tanpa emoji, tanpa markdown.
 */

export type BarterArbiterPromptInput = {
  requested: {
    title: string;
    categoryName: string;
    unit: string;
    quantity: number;
    valuePerUnit: number;
    total: number;
  };
  offered: {
    name: string;
    categoryName: string;
    unit: string;
    quantity: number;
    valuePerUnit: number;
    total: number;
  }[];
  offeredTotal: number;
  gapAmount: number;
  gapPercent: number;
  verdict: "balanced" | "favors_supplier" | "favors_buyer" | "unbalanced";
  /** Kandidat rekomendasi, sudah urut preferensi. AI memilih tepat satu. */
  candidates: unknown[];
};

const VERDICT_TEXT: Record<BarterArbiterPromptInput["verdict"], string> = {
  balanced: "seimbang",
  favors_supplier: "menguntungkan pemilik barang",
  favors_buyer: "menguntungkan penawar",
  unbalanced: "tidak seimbang",
};

export function buildBarterArbiterPrompt(input: BarterArbiterPromptInput): string {
  const facts = {
    barangDiminta: input.requested,
    barangDitawarkan: input.offered,
    totalDitawarkan: input.offeredTotal,
    selisihRupiah: input.gapAmount,
    selisihPersen: input.gapPercent,
    putusan: input.verdict,
    putusanDalamKata: VERDICT_TEXT[input.verdict],
  };

  return `Anda adalah penengah tukar-menukar hasil panen antar-tetangga di Indonesia. Penawar (pembaca penjelasan Anda) ingin menukar barang dari inventarisnya dengan barang milik tetangga.

Aturan yang wajib diikuti:
1. Gunakan Bahasa Indonesia, sapaan "Anda" untuk penawar, tanpa emoji, tanpa format markdown.
2. Angka di bawah adalah fakta. Jangan menghitung ulang, jangan mengoreksi, jangan menyebut angka lain. Tulis nominal rupiah dengan format "Rp 12.500".
3. Putusan sudah ditentukan. Tugas Anda menjelaskannya dalam dua sampai tiga kalimat, bukan mengubahnya.
4. Pilih tepat satu rekomendasi dari daftar kandidat. Salin objeknya apa adanya, kecuali isi "reason" yang boleh Anda tulis ulang dengan kalimat sendiri (maksimal 200 karakter). Utamakan kandidat paling awal kecuali ada alasan praktis yang jelas.
5. Bila putusan "balanced", rekomendasi harus berjenis "none".
6. Isi pairingNote hanya bila ada hal praktis, misalnya daya simpan kedua barang jauh berbeda atau satuannya mudah disalahpahami. Selain itu isi null.
7. Jangan menilai siapa yang curang. Nada netral dan membantu.

Fakta:
${JSON.stringify(facts, null, 2)}

Kandidat rekomendasi (urut preferensi):
${JSON.stringify(input.candidates, null, 2)}

Kembalikan HANYA JSON dengan format berikut (tanpa teks lain di luar JSON):
{
  "explanation": string (30 sampai 400 karakter),
  "recommendation": salah satu objek kandidat,
  "pairingNote": string atau null
}`;
}
