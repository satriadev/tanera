"use client";

import { useEffect, useState } from "react";

import { PriceEstimate, type PriceRange } from "@/components/shared/PriceEstimate";
import { Skeleton } from "@/components/ui/Skeleton";

import { getPriceHint } from "../server/actions";

/**
 * Panel estimasi harga di form listing — MKT-05 (rentang wajar) dan MKT-06
 * (peringatan bila harga menyimpang > 25 %). Data diambil ulang setiap kali
 * kategori berganti. Form TIDAK PERNAH gagal karena panel ini.
 */
export function PriceHintPanel(props: {
  categoryId: string | null;
  unit: string | null;
  pricePerUnit: number | null;
  tradeMode: "sell" | "barter" | "both" | null;
}) {
  const { categoryId } = props;
  const [state, setState] = useState<{
    categoryId: string | null;
    range: PriceRange | null;
  }>({ categoryId: null, range: null });

  useEffect(() => {
    if (!categoryId) return;
    let active = true;
    void getPriceHint({ categoryId }).then((result) => {
      if (active) setState({ categoryId, range: result.ok ? result.data : null });
    });
    return () => {
      active = false;
    };
  }, [categoryId]);

  if (!categoryId) return null;
  if (state.categoryId !== categoryId) {
    return (
      <Skeleton className="h-20 w-full rounded-lg" aria-label="Memuat harga pasar" />
    );
  }

  // Hanya-barter tidak punya harga jual; rentang tetap ditampilkan sebagai
  // acuan untuk mengisi nilai barter.
  const price = props.tradeMode === "barter" ? null : props.pricePerUnit;
  return (
    <PriceEstimate
      range={state.range}
      pricePerUnit={Number.isFinite(price) ? price : null}
      unit={props.unit}
      perspective="seller"
    />
  );
}
