import {
  IMAGE_ALLOWED_TYPES,
  IMAGE_COMPRESSION_QUALITY,
  IMAGE_MAX_BYTES,
  IMAGE_MAX_DIMENSION_PX,
} from "@/lib/config/constants";
import type { ErrorCode } from "@/lib/errors";

/**
 * Pembantu klien fitur obrolan.
 */

/**
 * Kompresi gambar di peramban — SPEC.md §8.4: sisi terpanjang 1600 px, JPEG
 * 0,8. Ini pertahanan utama terhadap unggahan besar; batas bucket hanya
 * jaring terakhir.
 *
 * Memakai `<canvas>` bawaan peramban, bukan pustaka tambahan. Bila nanti
 * `browser-image-compression` dipasang (M3), fungsi ini dapat digantikan.
 */
export async function compressImage(
  file: File,
): Promise<{ ok: true; dataUrl: string } | { ok: false; code: ErrorCode }> {
  if (!(IMAGE_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, code: "UPLOAD_WRONG_TYPE" };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      IMAGE_MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, code: "UPLOAD_FAILED" };
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const dataUrl = canvas.toDataURL("image/jpeg", IMAGE_COMPRESSION_QUALITY);
    // Panjang base64 ≈ 4/3 ukuran berkas.
    if ((dataUrl.length * 3) / 4 > IMAGE_MAX_BYTES)
      return { ok: false, code: "UPLOAD_TOO_LARGE" };
    return { ok: true, dataUrl };
  } catch {
    return { ok: false, code: "UPLOAD_FAILED" };
  }
}

/** Kunci hari untuk pemisah tanggal di ruang obrolan. */
export function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
