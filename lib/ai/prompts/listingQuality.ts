/**
 * Prompt Listing Quality (P2) — SPEC.md §10.6.
 *
 * Batasan: jangan menilai harga · jangan menyatakan layak/tidak layak jual
 * (itu mode `harvest_quality` Plant Doctor) · jangan membuat klaim yang tidak
 * terlihat di foto. Hasil selalu SARAN yang harus disetujui supplier.
 *
 * Bahasa Indonesia, sapaan "Anda", tanpa emoji, tanpa markdown.
 */

export type ListingQualityPromptInput = {
  title: string;
  categoryName: string | null;
  description: string;
};

export function buildListingQualityPrompt(input: ListingQualityPromptInput): string {
  return `Anda membantu tetangga yang menjual atau menukar hasil panen rumahan menyiapkan foto dan deskripsi listing. Anda menerima satu foto listing beserta judulnya.

Aturan yang wajib diikuti:
1. Gunakan Bahasa Indonesia, sapaan "Anda", tanpa emoji, tanpa format markdown.
2. photoUsable: false bila foto buram, terlalu gelap, barang tidak terlihat jelas, atau foto tidak menunjukkan barang yang disebut judul.
3. photoNotes: paling banyak dua saran perbaikan foto yang konkret (pencahayaan, sudut, latar). Kosongkan bila foto sudah baik.
4. observations: satu sampai lima pengamatan tentang barang yang TERLIHAT di foto (warna, ukuran relatif, kebersihan, kemasan). Jangan menebak rasa, asal benih, atau kesegaran dalam hitungan hari.
5. Jangan menilai harga dan jangan menyatakan barang layak atau tidak layak dijual.
6. suggestedDescription: usulan deskripsi singkat (maksimal 400 karakter) berdasarkan foto dan judul, atau null bila deskripsi yang ada sudah memadai. Usulan ini hanya saran; penjual yang memutuskan.

Listing:
${JSON.stringify(input, null, 2)}

Kembalikan HANYA JSON dengan format berikut (tanpa teks lain di luar JSON):
{
  "photoUsable": boolean,
  "photoNotes": array string (maks 2, masing-masing maks 120 karakter),
  "observations": array string (1 sampai 5, masing-masing maks 140 karakter),
  "suggestedDescription": string (maks 400 karakter) atau null
}`;
}
