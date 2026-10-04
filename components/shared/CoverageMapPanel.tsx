"use client";

import dynamic from "next/dynamic";

import type { CoverageArea } from "@/components/shared/CoverageMap";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Pembungkus klien untuk peta sebaran.
 *
 * Ada dua alasan berkas setipis ini perlu berdiri sendiri:
 *
 *  1. `dynamic(..., { ssr: false })` hanya boleh dipanggil dari Client
 *     Component, sedangkan halaman landing adalah Server Component.
 *  2. Leaflet menyentuh `window` saat modulnya dievaluasi, jadi ia memang
 *     tidak boleh ikut dirender di server.
 *
 * Halaman mengimpor komponen ini, bukan `CoverageMap` langsung.
 */
const CoverageMap = dynamic(
  () => import("@/components/shared/CoverageMap").then((m) => m.CoverageMap),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

export function CoverageMapPanel({ areas }: { areas: readonly CoverageArea[] }) {
  return <CoverageMap areas={areas} />;
}
