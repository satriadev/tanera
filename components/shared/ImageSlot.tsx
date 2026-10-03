import Image from "next/image";
import { ImageIcon } from "lucide-react";

import { isRemoteImageSrc } from "@/lib/storage";
import { cn } from "@/lib/utils";

/**
 * Ruang gambar.
 *
 * Satu komponen untuk dua keadaan:
 *
 *   · `src` ada     → gambar dirender
 *   · `src` kosong  → kotak bertanda yang menyebutkan gambar apa yang
 *                     seharusnya ada di situ
 *
 * Kotak penanda sengaja memakai garis putus-putus: ia harus terbaca sebagai
 * tempat yang belum diisi, bukan sebagai elemen desain. Dan ia TIDAK memakai
 * `<img src="">` — src kosong membuat peramban meminta ulang URL halaman.
 *
 * Mengisi gambar nanti cukup menambahkan `src` di `lib/content/landing.ts`;
 * markup halaman tidak perlu disentuh.
 *
 * Dua cara supplying gambar, keduanya sah:
 *
 *   · path lokal di `/public` (aset landing) → `next/image`
 *   · URL absolut dari Supabase Storage → `<img>` biasa. `next/image`
 *     mengunduh ulang gambar lewat server optimizer, sedangkan foto
 *     inventaris dilayani dari URL bertanda tangan yang hanya berlaku
 *     singkat — permintaan optimizer tidak membawa sesi itu. `remotePatterns`
 *     juga sengaja kosong; lihat `next.config.ts`.
 */

export type ImageSlotData = {
  /** Path di `/public`, URL absolut, atau `null` = belum ada. */
  src: string | null;
  /** Teks alternatif. Wajib — juga dipakai sebagai keterangan pada kotak. */
  alt: string;
};

const RATIO_CLASS = {
  "16/9": "aspect-video",
  "4/3": "aspect-[4/3]",
  "3/2": "aspect-[3/2]",
  "1/1": "aspect-square",
  "21/9": "aspect-[21/9]",
} as const;

export function ImageSlot({
  image,
  ratio = "4/3",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  showHint = true,
  className,
}: {
  image: ImageSlotData;
  ratio?: keyof typeof RATIO_CLASS;
  sizes?: string;
  priority?: boolean;
  /**
   * Menampilkan keterangan gambar pada kotak kosong.
   *
   * Matikan untuk slot kecil (avatar, ikon) — teksnya tidak muat dan hanya
   * jadi noda. Teks alternatifnya tetap ada di `alt` saat gambar diisi.
   */
  showHint?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-lg",
        RATIO_CLASS[ratio],
        image.src
          ? "border border-border bg-surface-muted"
          : "border border-dashed border-border-strong bg-surface-brand",
        className,
      )}
    >
      {image.src ? (
        isRemoteImageSrc(image.src) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image.src}
            alt={image.alt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={sizes}
            priority={priority}
            className="object-cover"
          />
        )
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <ImageIcon
            className="size-5 shrink-0 text-surface-brand-foreground/50"
            aria-hidden="true"
          />
          {showHint ? (
            <p className="max-w-xs text-caption text-muted-foreground">{image.alt}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

/**
 * Varian untuk logo mitra — rasio lebar dan latar netral, karena logo
 * biasanya berupa PNG transparan yang tenggelam di latar berwarna.
 */
export function LogoSlot({
  image,
  className,
}: {
  image: ImageSlotData;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-16 w-full items-center justify-center overflow-hidden rounded-md",
        image.src ? "bg-surface" : "border border-dashed border-border-strong bg-surface",
        className,
      )}
    >
      {image.src ? (
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes="(min-width: 640px) 20vw, 50vw"
          className="object-contain p-3"
        />
      ) : (
        <ImageIcon className="size-5 text-stone-400" aria-hidden="true" />
      )}
    </div>
  );
}
