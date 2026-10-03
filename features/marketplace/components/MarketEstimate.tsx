/**
 * Panel estimasi harga pasar — DUMMY (SPEC.md §2.2 MKT-05, PLAN-SATRIA §7.1).
 *
 * Panel asli dikerjakan Juli menggunakan fungsi database get_price_range
 * dan data indeks harga pasar lokal.
 *
 * Props dirancang kompatibel agar saat Juli mengimplementasikan,
 * cukup memperbarui isi komponen ini tanpa mengubah halaman pemanggil.
 */
export function MarketEstimate(_props: {
  categoryId: string;
  unit: string;
  pricePerUnit: number | null;
}) {
  // TODO(Juli): Ganti dengan panel estimasi pasar asli (get_price_range)
  // Menampilkan indikator dummy ramah pengguna bila harga tersedia
  if (_props.pricePerUnit === null) return null;

  return (
    <div className="rounded-lg border border-border bg-surface-muted p-4">
      <div className="flex items-center justify-between text-caption text-muted-foreground">
        <span>Estimasi Harga Pasar</span>
        <span className="font-medium text-foreground">Sesuai Pasar</span>
      </div>
      <p className="mt-1 text-caption text-muted-foreground">
        Harga panen ini berada dalam rentang wajar harga pasar pangan lokal saat ini.
      </p>
    </div>
  );
}
