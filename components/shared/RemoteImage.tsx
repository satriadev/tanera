"use client";

import { useState } from "react";

/**
 * `<img>` untuk URL Storage, dengan cadangan bila gambar gagal dimuat
 * (berkas terhapus, URL bertanda tangan kedaluwarsa, atau path data tiruan).
 * Dipisah dari `ImageSlot` supaya hanya bagian ini yang menjadi Client
 * Component.
 */
export function RemoteImage({
  src,
  alt,
  priority,
  fallback,
}: {
  src: string;
  alt: string;
  priority: boolean;
  fallback: React.ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return <>{fallback}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailedSrc(src)}
      // Gambar dari HTML server bisa gagal SEBELUM hidrasi — `onError` React
      // tidak pernah terpanggil untuknya. Periksa keadaannya saat terpasang.
      ref={(element) => {
        if (element?.complete && element.naturalWidth === 0) setFailedSrc(src);
      }}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
