import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";

import { Money } from "@/components/shared/Money";
import { Distance } from "@/components/shared/Distance";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import type { MarketplaceMapItem } from "../types";

/**
 * Daftar alternatif teks di bawah peta (Fase 8.4 & SPEC.md §2.2 MKT-13).
 * Memastikan peta bukan satu-satunya jalan untuk mengakses data produk.
 */
export function MapAccessibleList({ items }: { items: MarketplaceMapItem[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="map-listings-heading" className="space-y-4 pt-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <h2 id="map-listings-heading" className="text-h3">
          Daftar Panen di Area Ini
        </h2>
        <span className="text-caption text-muted-foreground">
          {items.length} hasil ditemukan
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="hover:shadow-xs flex flex-col justify-between rounded-lg border border-border bg-surface p-4 transition-all hover:border-border-strong"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <TradeModeLabel mode={item.tradeMode} />
                <Distance meters={item.distanceM} />
              </div>

              <h3 className="line-clamp-2 text-body-strong">{item.title}</h3>

              <div className="text-caption">
                {item.tradeMode === "barter" ? (
                  <span className="font-medium text-barter">Dibuka untuk barter</span>
                ) : item.pricePerUnit !== null ? (
                  <Money amount={item.pricePerUnit} unit={item.unit} />
                ) : null}
              </div>

              {item.areaLabel && (
                <p className="flex items-center gap-1 text-caption text-muted-foreground">
                  <MapPin className="size-3" aria-hidden="true" />
                  <span>{item.areaLabel}</span>
                </p>
              )}
            </div>

            <div className="mt-4 pt-2">
              <Link
                href={`/jelajah/${item.id}`}
                className="inline-flex items-center gap-1 text-caption font-semibold text-primary hover:underline"
              >
                <span>Lihat Detail Panen</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
