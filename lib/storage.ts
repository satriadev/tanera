import { clientEnv } from "@/lib/config/env";

/**
 * Bucket Supabase Storage — SPEC.md §8.4, DATABASE.md §9.
 *
 * Bucket `avatars`, `listing-images`, dan `forum-images` disajikan publik:
 * URL-nya bisa disusun di klien tanpa contendsi. `inventory-images` dan
 * `plant-scans` privat — URL-nya harus dibuat di server lewat
 * `createSignedUrl` (lihat `features/inventory/server/queries.ts`).
 */
export const STORAGE_BUCKETS = {
  avatars: "avatars",
  listingImages: "listing-images",
  inventoryImages: "inventory-images",
  forumImages: "forum-images",
  plantScans: "plant-scans",
} as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

/** Prefix yang menandai `src` sudah URL, bukan `storage_path`. */
const URL_PREFIXES = ["http://", "https://", "blob:", "data:"];

/** Apakah `src` sudah berupa URL absolut (atau blob) dan boleh dipakai apa adanya? */
export function isRemoteImageSrc(src: string): boolean {
  return URL_PREFIXES.some((prefix) => src.startsWith(prefix));
}

/**
 * Ubah `storage_path` menjadi URL absolut untuk bucket publik.
 *
 * Database menyimpan `<user_id>/<nama-berkas>`, bukan URL — jadi setiap
 * queries yang mengirim path ke Client Component harus mengubahnya lebih dulu.
 * `next/image` menolak path relatif tanpa garis miring di depan
 * ("Failed to construct 'URL': Invalid URL"), jadi konversi ini wajib,
 * bukan kosmetik.
 *
 * Nilai yang sudah URL (avatar, foto profil) atau path di `/public`
 * (aset landing) dikembalikan apa adanya.
 */
export function publicStorageUrl(
  bucket: StorageBucket,
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  if (isRemoteImageSrc(path) || path.startsWith("/")) return path;

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${clientEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodedPath}`;
}
