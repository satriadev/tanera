/**
 * Panel estimasi harga — DUMMY.
 *
 * Panel asli (MKT-05 estimasi dari get_price_range, MKT-06 peringatan >25%)
 * dikerjakan Juli. Lihat docs/tasks/BLOCKERS.md.
 *
 * Props sudah final — saat Juli mengimplementasikan, cukup mengganti isi
 * komponen ini tanpa mengubah halaman yang memakainya.
 *
 * Form TIDAK BOLEH gagal bila panel ini gagal/kosong.
 */
export function PriceHintPanel({
  categoryId: _categoryId,
  unit: _unit,
  pricePerUnit: _pricePerUnit,
  tradeMode: _tradeMode,
}: {
  categoryId: string | null;
  unit: string | null;
  pricePerUnit: number | null;
  tradeMode: "sell" | "barter" | "both" | null;
}) {
  // TODO(Juli): ganti dengan panel estimasi harga asli dari get_price_range
  // Saat ini tidak menampilkan apa-apa agar form tetap berfungsi.
  return null;
}
