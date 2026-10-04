import { PriceEstimate, type PriceRange } from "@/components/shared/PriceEstimate";

/**
 * Estimasi harga pasar di halaman produk — MKT-05/MKT-06. Data diambil
 * halaman (`getPriceRange`) dan diteruskan lewat props.
 */
export function MarketEstimate({
  range,
  unit,
  pricePerUnit,
}: {
  range: PriceRange | null;
  unit: string;
  pricePerUnit: number | null;
}) {
  // Listing hanya-barter tidak menampilkan harga (BR-09), jadi tidak ada
  // yang dibandingkan.
  if (pricePerUnit === null) return null;
  return (
    <PriceEstimate
      range={range}
      pricePerUnit={pricePerUnit}
      unit={unit}
      perspective="buyer"
    />
  );
}
